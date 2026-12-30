/**
 * Low-Overhead Batched Reading Activity Tracker
 *
 * Buffers reader interactions in memory and mirrors them to `sessionStorage`
 * so zero Firestore writes occur per click/keystroke/scroll.
 *
 * Aggregate day documents are flushed to `users/{uid}/activityDays/{YYYY-MM-DD}` ONLY:
 *  - on `visibilitychange` (when hidden)
 *  - on `pagehide`
 *  - every 60 seconds when dirty
 *  - or via an explicit `flushActivityNow()` call
 *
 * Guests keep the same compact aggregate day summaries locally in `localStorage`
 * so Wrapped works seamlessly offline and without an account.
 */

import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { firestore } from "../config/firebase";

export type ActivityShelfKind = "reading" | "want-to-read" | "finished";

export interface ActivityDayDoc {
  dateKey: string;
  searchCount: number;
  previewCount: number;
  progressLogCount: number;
  shelfChangeCount: number;
  pagesDelta: number;
  dwellSec: number;
  hourlyCounts: Record<string, number>;
  topQueries: Record<string, number>;
  topGenres: Record<string, number>;
  shelfActions: Record<string, number>;
  updatedAt?: string;
}

interface PendingBuffer {
  days: Record<string, ActivityDayDoc>;
  dirty: boolean;
  lastFlushAt: number;
}

const SESSION_BUFFER_KEY = "jawashelf_activity_buffer_v1";
const LOCAL_DAYS_KEY = "jawashelf_activity_days_v1";
const FLUSH_INTERVAL_MS = 60_000;
const SEARCH_DEBOUNCE_MS = 850;
const DWELL_TICK_MS = 10_000;
const DWELL_IDLE_CUTOFF_MS = 90_000;
const MAX_DWELL_PER_DAY = 14_400; // 4 hours/day cap
const MAX_PAGES_PER_EVENT = 2_000;
const MAX_MAP_KEYS = 12;
const MAX_LOCAL_DAYS = 400;
const REMOTE_CACHE_TTL_MS = 5 * 60_000;

let memoryBuffer: PendingBuffer = {
  days: {},
  dirty: false,
  lastFlushAt: 0,
};
let bufferHydrated = false;
let currentUid: string | null = null;
let flushInFlight = false;
let lastSearchQueryKey = "";
let lastSearchQueryAt = 0;
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSearchPayload: { query: string; genre?: string; source?: string } | null =
  null;
let lastInteractionAt = 0;

const remoteCache = new Map<string, { fetchedAt: number; days: ActivityDayDoc[] }>();

export function formatActivityDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function createEmptyActivityDay(dateKey: string): ActivityDayDoc {
  return {
    dateKey,
    searchCount: 0,
    previewCount: 0,
    progressLogCount: 0,
    shelfChangeCount: 0,
    pagesDelta: 0,
    dwellSec: 0,
    hourlyCounts: {},
    topQueries: {},
    topGenres: {},
    shelfActions: {},
  };
}

function sanitizeMapKey(raw: string, maxLen = 40): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[./$[\]*#`\\]/g, " ")
    .replace(/[^a-z0-9\s\-&'+]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function sanitizeNumberRecord(raw: unknown, maxKeys = 24): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const entries = Object.entries(raw as Record<string, unknown>)
    .map(([k, v]) => [k, typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0] as const)
    .filter(([k, v]) => Boolean(k) && v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxKeys);
  return Object.fromEntries(entries);
}

function capTopMap(record: Record<string, number>, maxKeys = MAX_MAP_KEYS): Record<string, number> {
  const entries = Object.entries(record)
    .filter(([k, v]) => Boolean(k) && Number.isFinite(v) && v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxKeys);
  return Object.fromEntries(entries);
}

export function normalizeActivityDay(
  dateKey: string,
  raw: Record<string, unknown> | null | undefined
): ActivityDayDoc {
  const safe = raw ?? {};
  const hourly: Record<string, number> = {};
  if (safe.hourlyCounts && typeof safe.hourlyCounts === "object") {
    for (const [h, v] of Object.entries(safe.hourlyCounts as Record<string, unknown>)) {
      const hourNum = Number.parseInt(h, 10);
      if (hourNum >= 0 && hourNum <= 23 && typeof v === "number" && Number.isFinite(v) && v > 0) {
        hourly[String(hourNum)] = Math.floor(v);
      }
    }
  }
  const num = (v: unknown, max = 1_000_000) =>
    typeof v === "number" && Number.isFinite(v) && v > 0
      ? Math.min(max, Math.floor(v))
      : 0;

  return {
    dateKey: typeof safe.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(safe.dateKey)
      ? safe.dateKey
      : dateKey,
    searchCount: num(safe.searchCount),
    previewCount: num(safe.previewCount),
    progressLogCount: num(safe.progressLogCount),
    shelfChangeCount: num(safe.shelfChangeCount),
    pagesDelta: num(safe.pagesDelta, 100_000),
    dwellSec: num(safe.dwellSec, MAX_DWELL_PER_DAY),
    hourlyCounts: hourly,
    topQueries: sanitizeNumberRecord(safe.topQueries, MAX_MAP_KEYS),
    topGenres: sanitizeNumberRecord(safe.topGenres, MAX_MAP_KEYS),
    shelfActions: sanitizeNumberRecord(safe.shelfActions, 6),
    updatedAt: typeof safe.updatedAt === "string" ? safe.updatedAt : undefined,
  };
}

export function mergeActivityDays(base: ActivityDayDoc, delta: ActivityDayDoc): ActivityDayDoc {
  const mergedHourly: Record<string, number> = { ...base.hourlyCounts };
  for (const [k, v] of Object.entries(delta.hourlyCounts)) {
    mergedHourly[k] = (mergedHourly[k] ?? 0) + v;
  }

  const mergedQueries: Record<string, number> = { ...base.topQueries };
  for (const [k, v] of Object.entries(delta.topQueries)) {
    mergedQueries[k] = (mergedQueries[k] ?? 0) + v;
  }

  const mergedGenres: Record<string, number> = { ...base.topGenres };
  for (const [k, v] of Object.entries(delta.topGenres)) {
    mergedGenres[k] = (mergedGenres[k] ?? 0) + v;
  }

  const mergedShelves: Record<string, number> = { ...base.shelfActions };
  for (const [k, v] of Object.entries(delta.shelfActions)) {
    mergedShelves[k] = (mergedShelves[k] ?? 0) + v;
  }

  return {
    dateKey: base.dateKey || delta.dateKey,
    searchCount: base.searchCount + delta.searchCount,
    previewCount: base.previewCount + delta.previewCount,
    progressLogCount: base.progressLogCount + delta.progressLogCount,
    shelfChangeCount: base.shelfChangeCount + delta.shelfChangeCount,
    pagesDelta: Math.min(100_000, base.pagesDelta + delta.pagesDelta),
    dwellSec: Math.min(MAX_DWELL_PER_DAY, base.dwellSec + delta.dwellSec),
    hourlyCounts: mergedHourly,
    topQueries: capTopMap(mergedQueries, MAX_MAP_KEYS),
    topGenres: capTopMap(mergedGenres, MAX_MAP_KEYS),
    shelfActions: capTopMap(mergedShelves, 6),
    updatedAt: delta.updatedAt || base.updatedAt || new Date().toISOString(),
  };
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function hydrateBuffer(): void {
  if (bufferHydrated || !isBrowser()) return;
  bufferHydrated = true;
  try {
    const raw = window.sessionStorage.getItem(SESSION_BUFFER_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<PendingBuffer>;
    if (parsed && parsed.days && typeof parsed.days === "object") {
      const cleanDays: Record<string, ActivityDayDoc> = {};
      for (const [k, v] of Object.entries(parsed.days)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k)) {
          cleanDays[k] = normalizeActivityDay(k, v as unknown as Record<string, unknown>);
        }
      }
      memoryBuffer = {
        days: cleanDays,
        dirty: Boolean(parsed.dirty && Object.keys(cleanDays).length > 0),
        lastFlushAt: typeof parsed.lastFlushAt === "number" ? parsed.lastFlushAt : 0,
      };
    }
  } catch {
    // Ignore storage quota/privacy failures
  }
}

function persistBuffer(): void {
  if (!isBrowser()) return;
  try {
    if (!memoryBuffer.dirty || Object.keys(memoryBuffer.days).length === 0) {
      window.sessionStorage.removeItem(SESSION_BUFFER_KEY);
    } else {
      window.sessionStorage.setItem(SESSION_BUFFER_KEY, JSON.stringify(memoryBuffer));
    }
  } catch {
    // Ignore storage failures
  }
}

function readLocalDaysMap(): Record<string, ActivityDayDoc> {
  if (!isBrowser()) return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_DAYS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Record<string, unknown>>;
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, ActivityDayDoc> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k)) {
        out[k] = normalizeActivityDay(k, v);
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeLocalDaysMap(daysMap: Record<string, ActivityDayDoc>): void {
  if (!isBrowser()) return;
  try {
    const sortedKeys = Object.keys(daysMap).sort().slice(-MAX_LOCAL_DAYS);
    const trimmed: Record<string, ActivityDayDoc> = {};
    for (const k of sortedKeys) trimmed[k] = daysMap[k];
    window.localStorage.setItem(LOCAL_DAYS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage failures
  }
}

function getOrCreatePendingDay(date: Date = new Date()): ActivityDayDoc {
  hydrateBuffer();
  const dateKey = formatActivityDateKey(date);
  if (!memoryBuffer.days[dateKey]) {
    memoryBuffer.days[dateKey] = createEmptyActivityDay(dateKey);
  }
  return memoryBuffer.days[dateKey];
}

function bumpHour(day: ActivityDayDoc, date: Date = new Date()): void {
  const hourKey = String(date.getHours());
  day.hourlyCounts[hourKey] = (day.hourlyCounts[hourKey] ?? 0) + 1;
}

function bumpGenres(day: ActivityDayDoc, categories?: string[] | null): void {
  if (!categories || categories.length === 0) return;
  for (const raw of categories.slice(0, 3)) {
    const primary = raw.split(/[/,&]/)[0] || raw;
    const key = sanitizeMapKey(primary, 32);
    if (!key) continue;
    day.topGenres[key] = (day.topGenres[key] ?? 0) + 1;
  }
  day.topGenres = capTopMap(day.topGenres, MAX_MAP_KEYS);
}

function markDirtyAndPersist(): void {
  memoryBuffer.dirty = true;
  persistBuffer();
}

function commitSearchQuery(queryText: string, genre?: string): void {
  const cleaned = sanitizeMapKey(queryText, 48);
  if (cleaned.length < 2) return;

  const now = Date.now();
  if (cleaned === lastSearchQueryKey && now - lastSearchQueryAt < 15_000) {
    return;
  }
  lastSearchQueryKey = cleaned;
  lastSearchQueryAt = now;

  const date = new Date(now);
  const day = getOrCreatePendingDay(date);
  day.searchCount += 1;
  day.topQueries[cleaned] = (day.topQueries[cleaned] ?? 0) + 1;
  day.topQueries = capTopMap(day.topQueries, MAX_MAP_KEYS);
  if (genre) bumpGenres(day, [genre]);
  bumpHour(day, date);
  day.updatedAt = date.toISOString();
  markDirtyAndPersist();
}

/**
 * Buffers a debounced `search_query` telemetry event.
 */
export function trackSearchQuery(queryText: string, options?: { genre?: string; source?: string }): void {
  if (!isBrowser()) return;
  const trimmed = queryText.trim();
  if (trimmed.length < 2) return;

  pendingSearchPayload = {
    query: trimmed,
    genre: options?.genre,
    source: options?.source,
  };
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
  }
  searchDebounceTimer = setTimeout(() => {
    const payload = pendingSearchPayload;
    pendingSearchPayload = null;
    searchDebounceTimer = null;
    if (payload) {
      commitSearchQuery(payload.query, payload.genre);
    }
  }, SEARCH_DEBOUNCE_MS);
}

/**
 * Buffers a `preview_open` event when the reader opens a book preview drawer or detail view.
 */
export function trackPreviewOpen(categories?: string[] | null): void {
  if (!isBrowser()) return;
  const now = new Date();
  const day = getOrCreatePendingDay(now);
  day.previewCount += 1;
  bumpGenres(day, categories);
  bumpHour(day, now);
  day.updatedAt = now.toISOString();
  markDirtyAndPersist();
}

/**
 * Buffers a `progress_log` event when pages/reading progress are logged.
 */
export function trackProgressLog(pagesDelta: number, categories?: string[] | null): void {
  if (!isBrowser()) return;
  const safeDelta = Number.isFinite(pagesDelta)
    ? Math.max(0, Math.min(MAX_PAGES_PER_EVENT, Math.round(pagesDelta)))
    : 0;
  const now = new Date();
  const day = getOrCreatePendingDay(now);
  day.progressLogCount += 1;
  day.pagesDelta = Math.min(100_000, day.pagesDelta + safeDelta);
  bumpGenres(day, categories);
  bumpHour(day, now);
  day.updatedAt = now.toISOString();
  markDirtyAndPersist();
}

/**
 * Buffers a `shelf_change` event when a book is added to or moved between shelves.
 */
export function trackShelfChange(shelf: ActivityShelfKind, categories?: string[] | null): void {
  if (!isBrowser()) return;
  const now = new Date();
  const day = getOrCreatePendingDay(now);
  day.shelfChangeCount += 1;
  day.shelfActions[shelf] = (day.shelfActions[shelf] ?? 0) + 1;
  bumpGenres(day, categories);
  bumpHour(day, now);
  day.updatedAt = now.toISOString();
  markDirtyAndPersist();
}

/**
 * Buffers active visible dwell time (seconds), strictly capped per day.
 */
export function trackDwellSeconds(seconds: number): void {
  if (!isBrowser()) return;
  const safe = Math.max(0, Math.min(120, Math.round(seconds)));
  if (safe <= 0) return;

  const now = new Date();
  const day = getOrCreatePendingDay(now);
  const localExisting = readLocalDaysMap()[day.dateKey]?.dwellSec ?? 0;
  const remaining = Math.max(0, MAX_DWELL_PER_DAY - localExisting - day.dwellSec);
  if (remaining <= 0) return;

  day.dwellSec += Math.min(safe, remaining);
  day.updatedAt = now.toISOString();
  markDirtyAndPersist();
}

export function setActivityTrackerUser(uid: string | null): void {
  currentUid = uid || null;
}

export function hasPendingActivity(): boolean {
  hydrateBuffer();
  return memoryBuffer.dirty && Object.keys(memoryBuffer.days).length > 0;
}

/**
 * Returns locally persisted day summaries merged with any unflushed session buffer.
 */
export function getLocalActivityDays(startKey?: string, endKey?: string): ActivityDayDoc[] {
  if (!isBrowser()) return [];
  hydrateBuffer();
  const mergedMap = readLocalDaysMap();

  for (const [dateKey, delta] of Object.entries(memoryBuffer.days)) {
    mergedMap[dateKey] = mergedMap[dateKey]
      ? mergeActivityDays(mergedMap[dateKey], delta)
      : delta;
  }

  return Object.values(mergedMap)
    .filter((day) => {
      if (startKey && day.dateKey < startKey) return false;
      if (endKey && day.dateKey > endKey) return false;
      return true;
    })
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

/**
 * Flushes buffered aggregate day docs to `localStorage` and, when signed in,
 * writes merged day totals to `users/{uid}/activityDays/{YYYY-MM-DD}`.
 */
export async function flushActivityNow(uidOverride?: string | null): Promise<boolean> {
  if (!isBrowser() || flushInFlight) return false;
  hydrateBuffer();

  // Flush any debounced search immediately so nothing is lost on pagehide
  if (searchDebounceTimer && pendingSearchPayload) {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = null;
    const payload = pendingSearchPayload;
    pendingSearchPayload = null;
    commitSearchQuery(payload.query, payload.genre);
  }

  if (!memoryBuffer.dirty || Object.keys(memoryBuffer.days).length === 0) {
    return false;
  }

  const snapshotDays = memoryBuffer.days;
  memoryBuffer = {
    days: {},
    dirty: false,
    lastFlushAt: Date.now(),
  };
  persistBuffer();
  flushInFlight = true;

  try {
    // 1. Always merge into local day cache first
    const localMap = readLocalDaysMap();
    const mergedEntries: ActivityDayDoc[] = [];
    for (const [dateKey, delta] of Object.entries(snapshotDays)) {
      const next = localMap[dateKey]
        ? mergeActivityDays(localMap[dateKey], delta)
        : normalizeActivityDay(dateKey, delta as unknown as Record<string, unknown>);
      localMap[dateKey] = next;
      mergedEntries.push(next);
    }
    writeLocalDaysMap(localMap);

    // 2. Sync merged day aggregate to Firestore only when authenticated
    const targetUid = uidOverride !== undefined ? uidOverride : currentUid;
    if (targetUid && firestore) {
      await Promise.all(
        mergedEntries.map((day) =>
          setDoc(
            doc(firestore!, "users", targetUid, "activityDays", day.dateKey),
            {
              dateKey: day.dateKey,
              searchCount: day.searchCount,
              previewCount: day.previewCount,
              progressLogCount: day.progressLogCount,
              shelfChangeCount: day.shelfChangeCount,
              pagesDelta: day.pagesDelta,
              dwellSec: day.dwellSec,
              hourlyCounts: day.hourlyCounts,
              topQueries: capTopMap(day.topQueries, MAX_MAP_KEYS),
              topGenres: capTopMap(day.topGenres, MAX_MAP_KEYS),
              shelfActions: capTopMap(day.shelfActions, 6),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        )
      );
      remoteCache.delete(targetUid);
    }

    return true;
  } catch {
    // Put failed deltas back into buffer so next flush retries cleanly
    for (const [dateKey, delta] of Object.entries(snapshotDays)) {
      memoryBuffer.days[dateKey] = memoryBuffer.days[dateKey]
        ? mergeActivityDays(memoryBuffer.days[dateKey], delta)
        : delta;
    }
    memoryBuffer.dirty = true;
    persistBuffer();
    return false;
  } finally {
    flushInFlight = false;
  }
}

/**
 * Fetches aggregate `activityDays` for a user within `[startKey, endKey]`,
 * combining Firestore results (5-min memory cache) with local/unflushed deltas.
 */
export async function fetchActivityDays(
  uid: string | null,
  startKey: string,
  endKey: string
): Promise<ActivityDayDoc[]> {
  const localDays = getLocalActivityDays(startKey, endKey);
  if (!uid || !firestore) return localDays;

  const cacheKey = `${uid}`;
  const cached = remoteCache.get(cacheKey);
  let remoteDays: ActivityDayDoc[] = [];

  if (cached && Date.now() - cached.fetchedAt < REMOTE_CACHE_TTL_MS) {
    remoteDays = cached.days.filter(
      (d) => d.dateKey >= startKey && d.dateKey <= endKey
    );
  } else {
    try {
      const colRef = collection(firestore, "users", uid, "activityDays");
      const q = query(
        colRef,
        where("dateKey", ">=", startKey),
        where("dateKey", "<=", endKey)
      );
      const snap = await getDocs(q);
      remoteDays = snap.docs
        .map((d) => normalizeActivityDay(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

      // Keep local mirror fresh when viewing larger windows
      if (startKey <= formatActivityDateKey(new Date(Date.now() - 30 * 86_400_000))) {
        remoteCache.set(cacheKey, { fetchedAt: Date.now(), days: remoteDays });
      }
      const localMap = readLocalDaysMap();
      let changed = false;
      for (const rd of remoteDays) {
        const existing = localMap[rd.dateKey];
        if (!existing) {
          localMap[rd.dateKey] = rd;
          changed = true;
        } else {
          // Take max of monotonic counters to avoid double counting
          localMap[rd.dateKey] = {
            ...existing,
            searchCount: Math.max(existing.searchCount, rd.searchCount),
            previewCount: Math.max(existing.previewCount, rd.previewCount),
            progressLogCount: Math.max(existing.progressLogCount, rd.progressLogCount),
            shelfChangeCount: Math.max(existing.shelfChangeCount, rd.shelfChangeCount),
            pagesDelta: Math.max(existing.pagesDelta, rd.pagesDelta),
            dwellSec: Math.max(existing.dwellSec, rd.dwellSec),
            hourlyCounts: { ...rd.hourlyCounts, ...existing.hourlyCounts },
            topQueries: capTopMap({ ...rd.topQueries, ...existing.topQueries }, MAX_MAP_KEYS),
            topGenres: capTopMap({ ...rd.topGenres, ...existing.topGenres }, MAX_MAP_KEYS),
            shelfActions: capTopMap({ ...rd.shelfActions, ...existing.shelfActions }, 6),
          };
          changed = true;
        }
      }
      if (changed) writeLocalDaysMap(localMap);
    } catch {
      return localDays;
    }
  }

  // Merge remote + pending local session deltas cleanly
  const byKey = new Map<string, ActivityDayDoc>();
  for (const d of remoteDays) byKey.set(d.dateKey, d);
  for (const d of localDays) {
    const existing = byKey.get(d.dateKey);
    if (!existing) {
      byKey.set(d.dateKey, d);
    } else {
      byKey.set(d.dateKey, {
        ...existing,
        searchCount: Math.max(existing.searchCount, d.searchCount),
        previewCount: Math.max(existing.previewCount, d.previewCount),
        progressLogCount: Math.max(existing.progressLogCount, d.progressLogCount),
        shelfChangeCount: Math.max(existing.shelfChangeCount, d.shelfChangeCount),
        pagesDelta: Math.max(existing.pagesDelta, d.pagesDelta),
        dwellSec: Math.max(existing.dwellSec, d.dwellSec),
        hourlyCounts: Object.keys(d.hourlyCounts).length >= Object.keys(existing.hourlyCounts).length
          ? d.hourlyCounts
          : existing.hourlyCounts,
        topQueries: Object.keys(d.topQueries).length >= Object.keys(existing.topQueries).length
          ? d.topQueries
          : existing.topQueries,
        topGenres: Object.keys(d.topGenres).length >= Object.keys(existing.topGenres).length
          ? d.topGenres
          : existing.topGenres,
        shelfActions: Object.keys(d.shelfActions).length >= Object.keys(existing.shelfActions).length
          ? d.shelfActions
          : existing.shelfActions,
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

/**
 * Starts the single lifecycle loop for:
 *  - active visible `dwell_sec` accumulation
 *  - 60-second dirty flushes
 *  - `visibilitychange` (hidden) and `pagehide` flushes
 */
export function startActivityTrackerLifecycle(uid: string | null): () => void {
  if (!isBrowser()) return () => {};
  hydrateBuffer();
  setActivityTrackerUser(uid);
  lastInteractionAt = Date.now();

  const bumpInteraction = () => {
    lastInteractionAt = Date.now();
  };

  const handleVisibility = () => {
    if (document.visibilityState === "hidden") {
      void flushActivityNow(uid);
    } else {
      lastInteractionAt = Date.now();
    }
  };

  const handlePageHide = () => {
    void flushActivityNow(uid);
  };

  const dwellTimer = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    if (Date.now() - lastInteractionAt > DWELL_IDLE_CUTOFF_MS) return;
    trackDwellSeconds(DWELL_TICK_MS / 1000);
  }, DWELL_TICK_MS);

  const flushTimer = setInterval(() => {
    if (hasPendingActivity()) {
      void flushActivityNow(uid);
    }
  }, FLUSH_INTERVAL_MS);

  window.addEventListener("pointerdown", bumpInteraction, { passive: true });
  window.addEventListener("keydown", bumpInteraction, { passive: true });
  window.addEventListener("scroll", bumpInteraction, { passive: true });
  window.addEventListener("pagehide", handlePageHide);
  document.addEventListener("visibilitychange", handleVisibility);

  return () => {
    clearInterval(dwellTimer);
    clearInterval(flushTimer);
    window.removeEventListener("pointerdown", bumpInteraction);
    window.removeEventListener("keydown", bumpInteraction);
    window.removeEventListener("scroll", bumpInteraction);
    window.removeEventListener("pagehide", handlePageHide);
    document.removeEventListener("visibilitychange", handleVisibility);
    if (hasPendingActivity()) {
      void flushActivityNow(uid);
    }
  };
}
