/**
 * Shared Server-Side AI Companion Cache Layer
 *
 * Deterministic cache paths:
 *  - Recap:   `aiCache/recap_${volumeId}_${progressBucket}` (progress rounded DOWN to 0/25/50/75/100)
 *  - Match:   `aiCache/match_${volumeId}_${userTasteHash}` (short hash of top 3 favourite/finished IDs)
 *  - Vibe:    `users/${uid}/insights/shelfVibe` (per-user shelf vibe; in-memory only for guests)
 *  - Wrapped: `aiCache/wrapped_${period}_${hash}` (immutable for closed past periods; delta-gated for active weeks)
 *
 * Uses Firestore REST when `NEXT_PUBLIC_FIREBASE_PROJECT_ID` is configured (no Admin SDK
 * dependency required) and always keeps a bounded in-memory LRU Map fallback so local,
 * preview, and unconfigured environments operate seamlessly.
 */

import crypto from "crypto";
import type { AiProvider } from "./ai";
import { isValidBookId } from "./rateLimit";

export type CompanionCacheMode = "recap" | "match" | "vibe" | "wrapped" | "characters";
export type ProgressBucket = 0 | 25 | 50 | 75 | 100;

export interface SuggestedShelf {
  name: string;
  description: string;
}

export interface CharacterCardItem {
  name: string;
  role: string;
  relation: string;
}

export interface CachedInsight {
  mode: CompanionCacheMode;
  text: string;
  bullets?: string[];
  characters?: CharacterCardItem[];
  tags: string[];
  badge?: string;
  suggestedShelves?: SuggestedShelf[];
  shelfHash?: string;
  progressBucket?: ProgressBucket;
  /** Wrapped-specific cached captions & delta gate metadata */
  wrappedPeriod?: "week" | "month" | "year";
  wrappedHash?: string;
  wrappedTone?: "nice" | "roast";
  activityScore?: number;
  isClosedPeriod?: boolean;
  receiptTitle?: string;
  receiptDiagnosis?: string;
  captions?: Record<string, string>;
  provider?: AiProvider;
  model?: string;
  updatedAt: string;
}

export interface AiCacheTarget {
  /** Logical cache key used for the in-memory Map (matches Firestore path when backed by Firestore). */
  key: string;
  /** Firestore document path relative to `documents/`, or null for in-memory-only entries. */
  firestorePath: string | null;
  /** Parent collection path for write-once `POST ?documentId=` creates. */
  firestoreCollection: string | null;
  /** Document ID inside `firestoreCollection`. */
  docId: string | null;
  /** True for user-scoped documents (`users/{uid}/insights/shelfVibe`) that allow upsert & need Bearer auth to read. */
  userScoped: boolean;
}

export interface AiCacheReadResult {
  entry: CachedInsight;
  source: "memory" | "firestore";
}

interface MemoryCacheItem {
  entry: CachedInsight;
  expiresAt: number;
}

const MEMORY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_MEMORY_ENTRIES = 300;
const FIRESTORE_TIMEOUT_MS = 2_500;
const SAFE_DOC_SEGMENT_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

const globalForAiCache = globalThis as typeof globalThis & {
  __bookifyAiCacheStore?: Map<string, MemoryCacheItem>;
};

const memoryStore =
  globalForAiCache.__bookifyAiCacheStore ??
  (globalForAiCache.__bookifyAiCacheStore = new Map<string, MemoryCacheItem>());

function assertServerOnly(): void {
  if (typeof window !== "undefined") {
    throw new Error("lib/aiCache.ts is server-only");
  }
}

function getFirestoreProjectId(): string | null {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  return projectId || null;
}

function shortHash(input: string, length = 10): string {
  return crypto
    .createHash("sha256")
    .update(input)
    .digest("hex")
    .slice(0, length);
}

function readMemory(key: string): CachedInsight | null {
  const item = memoryStore.get(key);
  if (!item) return null;
  if (Date.now() > item.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  memoryStore.delete(key);
  memoryStore.set(key, item);
  return item.entry;
}

function writeMemory(key: string, entry: CachedInsight): void {
  if (memoryStore.size >= MAX_MEMORY_ENTRIES) {
    const oldest = memoryStore.keys().next().value;
    if (oldest) memoryStore.delete(oldest);
  }
  memoryStore.set(key, {
    entry,
    expiresAt: Date.now() + MEMORY_TTL_MS,
  });
}

/**
 * Computes the deterministic 25% progress bucket by rounding `pagesRead / totalPages`
 * (or an explicit percentage) DOWN to the nearest 25%: `0 | 25 | 50 | 75 | 100`.
 */
export function computeProgressBucket(
  progressPercent?: unknown,
  pagesRead?: unknown,
  totalPages?: unknown
): ProgressBucket {
  let percent: number | null = null;

  const parsedPages =
    typeof pagesRead === "number"
      ? pagesRead
      : typeof pagesRead === "string" && pagesRead.trim()
      ? Number.parseFloat(pagesRead)
      : NaN;
  const parsedTotal =
    typeof totalPages === "number"
      ? totalPages
      : typeof totalPages === "string" && totalPages.trim()
      ? Number.parseFloat(totalPages)
      : NaN;

  if (
    Number.isFinite(parsedPages) &&
    Number.isFinite(parsedTotal) &&
    parsedTotal > 0
  ) {
    percent = (parsedPages / parsedTotal) * 100;
  } else if (
    typeof progressPercent === "number" &&
    Number.isFinite(progressPercent)
  ) {
    percent = progressPercent;
  } else if (typeof progressPercent === "string" && progressPercent.trim()) {
    const parsed = Number.parseFloat(progressPercent);
    if (Number.isFinite(parsed)) percent = parsed;
  }

  if (percent === null || !Number.isFinite(percent) || percent <= 0) return 0;
  if (percent >= 100) return 100;

  const floored = Math.floor(percent / 25) * 25;
  if (floored <= 0) return 0;
  if (floored >= 100) return 100;
  return floored as ProgressBucket;
}

/**
 * Produces a deterministic short hash from the reader's top 3 favourite/finished IDs.
 */
export function computeUserTasteHash(tasteIds: string[]): string {
  const top3 = Array.from(
    new Set(
      tasteIds
        .map((id) => id.trim())
        .filter((id) => Boolean(id) && isValidBookId(id))
    )
  )
    .slice(0, 3)
    .sort();

  if (top3.length === 0) return "anon";
  return shortHash(top3.join("|"), 10);
}

/**
 * Resolves the deterministic cache key and Firestore document path for any companion mode.
 */
export function resolveAiCacheTarget(params: {
  mode: CompanionCacheMode;
  volumeId?: string;
  title: string;
  authors: string[];
  progressBucket?: ProgressBucket;
  tasteIds?: string[];
  uid?: string | null;
  mood?: string;
  wrappedPeriod?: "week" | "month" | "year";
  wrappedHash?: string;
}): AiCacheTarget {
  const {
    mode,
    volumeId,
    title,
    authors,
    progressBucket,
    tasteIds,
    uid,
    mood,
    wrappedPeriod,
    wrappedHash,
  } = params;

  if (mode === "wrapped") {
    const safePeriod =
      wrappedPeriod === "month" || wrappedPeriod === "year"
        ? wrappedPeriod
        : "week";
    const cleanedHash = (wrappedHash || "")
      .replace(/[^A-Za-z0-9_-]/g, "")
      .slice(0, 32);
    const safeHash =
      cleanedHash || shortHash(`${safePeriod}|${title}|${mood || ""}`, 12);
    const docId = `wrapped_${safePeriod}_${safeHash}`.slice(0, 106);
    const path = `aiCache/${docId}`;
    return {
      key: path,
      firestorePath: path,
      firestoreCollection: "aiCache",
      docId,
      userScoped: false,
    };
  }

  const safeVolumeSegment =
    volumeId && isValidBookId(volumeId)
      ? volumeId.trim()
      : `h_${shortHash(`${title.toLowerCase()}|${(authors[0] || "").toLowerCase()}`, 12)}`;

  if (mode === "characters") {
    const bucket = progressBucket ?? 0;
    const docId = `chars_${safeVolumeSegment}_${bucket}`.slice(0, 106);
    const path = `aiCache/${docId}`;
    return {
      key: path,
      firestorePath: path,
      firestoreCollection: "aiCache",
      docId,
      userScoped: false,
    };
  }

  if (mode === "recap") {
    const bucket = progressBucket ?? 0;
    const docId = `recap_${safeVolumeSegment}_${bucket}`.slice(0, 106);
    const path = `aiCache/${docId}`;
    return {
      key: path,
      firestorePath: path,
      firestoreCollection: "aiCache",
      docId,
      userScoped: false,
    };
  }

  if (mode === "match") {
    const tasteHash = computeUserTasteHash(tasteIds ?? []);
    const docId = `match_${safeVolumeSegment}_${tasteHash}`.slice(0, 106);
    const path = `aiCache/${docId}`;
    return {
      key: path,
      firestorePath: path,
      firestoreCollection: "aiCache",
      docId,
      userScoped: false,
    };
  }

  // mode === "vibe": users/${uid}/insights/shelfVibe when authenticated
  const cleanUid = uid?.trim();
  if (cleanUid && SAFE_DOC_SEGMENT_REGEX.test(cleanUid)) {
    const collection = `users/${cleanUid}/insights`;
    const docId = "shelfVibe";
    const path = `${collection}/${docId}`;
    return {
      key: path,
      firestorePath: path,
      firestoreCollection: collection,
      docId,
      userScoped: true,
    };
  }

  // Guests cannot write to users/{uid}; use deterministic in-memory key only
  const guestSeed = `${title.toLowerCase()}|${(authors[0] || "").toLowerCase()}|${(
    mood || ""
  ).toLowerCase()}`;
  return {
    key: `memory/vibe_${shortHash(guestSeed, 16)}`,
    firestorePath: null,
    firestoreCollection: null,
    docId: null,
    userScoped: false,
  };
}

function encodeFirestorePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

function parseProgressBucketField(raw: string | undefined): ProgressBucket | undefined {
  if (typeof raw !== "string") return undefined;
  const parsed = Number.parseInt(raw, 10);
  if (
    parsed === 0 ||
    parsed === 25 ||
    parsed === 50 ||
    parsed === 75 ||
    parsed === 100
  ) {
    return parsed;
  }
  return undefined;
}

/**
 * Checks in-memory LRU cache first, then Firestore REST if configured.
 * Gracefully returns `null` when Firestore isn't configured or unreachable.
 */
export async function readAiCache(
  target: AiCacheTarget,
  options?: { bearerToken?: string | null }
): Promise<AiCacheReadResult | null> {
  assertServerOnly();

  const memHit = readMemory(target.key);
  if (memHit) {
    return { entry: memHit, source: "memory" };
  }

  const projectId = getFirestoreProjectId();
  if (!projectId || !target.firestorePath) return null;
  if (target.userScoped && !options?.bearerToken) return null;

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/${encodeFirestorePath(target.firestorePath)}`;

    const headers: Record<string, string> = {};
    if (options?.bearerToken) {
      headers.Authorization = `Bearer ${options.bearerToken}`;
    }

    const res = await fetch(url, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(FIRESTORE_TIMEOUT_MS),
    });

    if (!res.ok) return null;

    const json = (await res.json()) as {
      fields?: {
        mode?: { stringValue?: string };
        text?: { stringValue?: string };
        badge?: { stringValue?: string };
        shelfHash?: { stringValue?: string };
        tags?: { arrayValue?: { values?: Array<{ stringValue?: string }> } };
        suggestedShelves?: {
          arrayValue?: {
            values?: Array<{
              mapValue?: {
                fields?: {
                  name?: { stringValue?: string };
                  description?: { stringValue?: string };
                };
              };
            }>;
          };
        };
        progressBucket?: { integerValue?: string };
        wrappedPeriod?: { stringValue?: string };
        wrappedHash?: { stringValue?: string };
        wrappedTone?: { stringValue?: string };
        activityScore?: { integerValue?: string; doubleValue?: number };
        isClosedPeriod?: { booleanValue?: boolean };
        receiptTitle?: { stringValue?: string };
        receiptDiagnosis?: { stringValue?: string };
        captions?: {
          mapValue?: {
            fields?: Record<string, { stringValue?: string }>;
          };
        };
        updatedAt?: { timestampValue?: string };
      };
    };

    const text = json.fields?.text?.stringValue?.trim();
    if (!text) return null;

    const rawMode = json.fields?.mode?.stringValue;
    const mode: CompanionCacheMode =
      rawMode === "recap" ||
      rawMode === "match" ||
      rawMode === "vibe" ||
      rawMode === "wrapped"
        ? rawMode
        : "recap";

    const rawPeriod = json.fields?.wrappedPeriod?.stringValue;
    const wrappedPeriod =
      rawPeriod === "week" || rawPeriod === "month" || rawPeriod === "year"
        ? rawPeriod
        : undefined;
    const rawTone = json.fields?.wrappedTone?.stringValue;
    const wrappedTone =
      rawTone === "nice" || rawTone === "roast" ? rawTone : undefined;
    const rawScore = json.fields?.activityScore?.doubleValue ??
      (typeof json.fields?.activityScore?.integerValue === "string"
        ? Number.parseFloat(json.fields.activityScore.integerValue)
        : undefined);
    const activityScore =
      typeof rawScore === "number" && Number.isFinite(rawScore)
        ? rawScore
        : undefined;
    const captions: Record<string, string> = {};
    if (json.fields?.captions?.mapValue?.fields) {
      for (const [k, v] of Object.entries(json.fields.captions.mapValue.fields)) {
        const val = v?.stringValue?.trim();
        if (val) captions[k] = val.slice(0, 220);
      }
    }

    const tags = Array.isArray(json.fields?.tags?.arrayValue?.values)
      ? json.fields!.tags!.arrayValue!.values!
          .map((item) => item?.stringValue?.trim() || "")
          .filter(Boolean)
          .slice(0, 5)
      : [];

    const suggestedShelves = Array.isArray(
      json.fields?.suggestedShelves?.arrayValue?.values
    )
      ? json.fields!.suggestedShelves!.arrayValue!.values!
          .map((item) => {
            const name = item?.mapValue?.fields?.name?.stringValue?.trim() || "";
            const description =
              item?.mapValue?.fields?.description?.stringValue?.trim() || "";
            return name ? { name, description } : null;
          })
          .filter((item): item is SuggestedShelf => Boolean(item))
          .slice(0, 2)
      : [];

    const badge = json.fields?.badge?.stringValue?.trim() || undefined;
    const shelfHash = json.fields?.shelfHash?.stringValue?.trim() || undefined;

    const entry: CachedInsight = {
      mode,
      text,
      tags,
      ...(badge ? { badge } : {}),
      ...(suggestedShelves.length > 0 ? { suggestedShelves } : {}),
      ...(shelfHash ? { shelfHash } : {}),
      progressBucket: parseProgressBucketField(
        json.fields?.progressBucket?.integerValue
      ),
      ...(wrappedPeriod ? { wrappedPeriod } : {}),
      ...(json.fields?.wrappedHash?.stringValue
        ? { wrappedHash: json.fields.wrappedHash.stringValue }
        : {}),
      ...(wrappedTone ? { wrappedTone } : {}),
      ...(typeof activityScore === "number" ? { activityScore } : {}),
      ...(typeof json.fields?.isClosedPeriod?.booleanValue === "boolean"
        ? { isClosedPeriod: json.fields.isClosedPeriod.booleanValue }
        : {}),
      ...(json.fields?.receiptTitle?.stringValue
        ? { receiptTitle: json.fields.receiptTitle.stringValue }
        : {}),
      ...(json.fields?.receiptDiagnosis?.stringValue
        ? { receiptDiagnosis: json.fields.receiptDiagnosis.stringValue }
        : {}),
      ...(Object.keys(captions).length > 0 ? { captions } : {}),
      model: "firestore-cache",
      updatedAt:
        json.fields?.updatedAt?.timestampValue || new Date().toISOString(),
    };

    writeMemory(target.key, entry);
    return { entry, source: "firestore" };
  } catch {
    return null;
  }
}

/**
 * Writes an insight to the in-memory LRU cache and best-effort to Firestore REST
 * when configured and a valid Bearer token is available. Never throws.
 */
export async function writeAiCache(
  target: AiCacheTarget,
  entry: Omit<CachedInsight, "updatedAt">,
  options?: { bearerToken?: string | null }
): Promise<boolean> {
  assertServerOnly();

  const updatedAt = new Date().toISOString();
  const fullEntry: CachedInsight = {
    ...entry,
    updatedAt,
  };

  writeMemory(target.key, fullEntry);

  const projectId = getFirestoreProjectId();
  const bearerToken = options?.bearerToken;
  if (
    !projectId ||
    !bearerToken ||
    !target.firestorePath ||
    !target.firestoreCollection ||
    !target.docId
  ) {
    return false;
  }

  try {
    const fields: Record<string, unknown> = {
      mode: { stringValue: entry.mode },
      text: { stringValue: entry.text.slice(0, 600) },
      updatedAt: { timestampValue: updatedAt },
    };

    if (entry.tags.length > 0) {
      fields.tags = {
        arrayValue: {
          values: entry.tags.slice(0, 5).map((tag) => ({
            stringValue: tag.slice(0, 32),
          })),
        },
      };
    }

    if (entry.badge) {
      fields.badge = { stringValue: entry.badge.slice(0, 32) };
    }

    if (entry.shelfHash) {
      fields.shelfHash = { stringValue: entry.shelfHash.slice(0, 32) };
    }

    if (entry.suggestedShelves && entry.suggestedShelves.length > 0) {
      fields.suggestedShelves = {
        arrayValue: {
          values: entry.suggestedShelves.slice(0, 2).map((shelf) => ({
            mapValue: {
              fields: {
                name: { stringValue: shelf.name.slice(0, 60) },
                description: { stringValue: shelf.description.slice(0, 140) },
              },
            },
          })),
        },
      };
    }

    if (typeof entry.progressBucket === "number") {
      fields.progressBucket = { integerValue: String(entry.progressBucket) };
    }

    if (entry.wrappedPeriod) {
      fields.wrappedPeriod = { stringValue: entry.wrappedPeriod };
    }
    if (entry.wrappedHash) {
      fields.wrappedHash = { stringValue: entry.wrappedHash.slice(0, 32) };
    }
    if (entry.wrappedTone) {
      fields.wrappedTone = { stringValue: entry.wrappedTone };
    }
    if (typeof entry.activityScore === "number" && Number.isFinite(entry.activityScore)) {
      fields.activityScore = { integerValue: String(Math.round(entry.activityScore)) };
    }
    if (typeof entry.isClosedPeriod === "boolean") {
      fields.isClosedPeriod = { booleanValue: entry.isClosedPeriod };
    }
    if (entry.receiptTitle) {
      fields.receiptTitle = { stringValue: entry.receiptTitle.slice(0, 80) };
    }
    if (entry.receiptDiagnosis) {
      fields.receiptDiagnosis = { stringValue: entry.receiptDiagnosis.slice(0, 220) };
    }
    if (entry.captions && Object.keys(entry.captions).length > 0) {
      const mapFields: Record<string, { stringValue: string }> = {};
      for (const [k, v] of Object.entries(entry.captions).slice(0, 10)) {
        const cleanKey = k.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
        if (cleanKey && v.trim()) {
          mapFields[cleanKey] = { stringValue: v.trim().slice(0, 220) };
        }
      }
      if (Object.keys(mapFields).length > 0) {
        fields.captions = { mapValue: { fields: mapFields } };
      }
    }

    // `aiCache/*` is write-once create (POST ?documentId=...);
    // `users/{uid}/insights/shelfVibe` allows owner upsert (PATCH).
    const url = target.userScoped
      ? `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          projectId
        )}/databases/(default)/documents/${encodeFirestorePath(target.firestorePath)}`
      : `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          projectId
        )}/databases/(default)/documents/${encodeFirestorePath(
          target.firestoreCollection
        )}?documentId=${encodeURIComponent(target.docId)}`;

    const res = await fetch(url, {
      method: target.userScoped ? "PATCH" : "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${bearerToken}`,
      },
      body: JSON.stringify({ fields }),
      signal: AbortSignal.timeout(FIRESTORE_TIMEOUT_MS),
    });

    return res.ok;
  } catch {
    return false;
  }
}
