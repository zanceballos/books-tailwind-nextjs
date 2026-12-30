/**
 * Deterministic Wrapped / Weekly Review Deck Builder
 *
 * Pure, zero-LLM computation over `ReaderStoreData` + batched `ActivityDayDoc[]`.
 * Supports `week`, `month`, and `year` windows (both active and closed past periods),
 * computes reader tier (`explorer` | `steady` | `curator` | `power`),
 * hour/day activity strips, top search & genre signals, ghost/stalled books,
 * and paired `nice` | `roast` commentary keys.
 */

import type { ActivityDayDoc } from "./activityTracker";
import type { ReaderStoreData, ShelfBookEntry } from "../hooks/useReaderStore";

export type WrappedPeriod = "week" | "month" | "year";
export type ReaderTier = "explorer" | "steady" | "curator" | "power";
export type WrappedTone = "nice" | "roast";
export type WrappedCardPalette =
  | "fig"
  | "aubergine"
  | "apricot"
  | "sage"
  | "plum"
  | "paper";

export type WrappedCardKind =
  | "cover"
  | "vs"
  | "hours"
  | "streak"
  | "signals"
  | "ghost"
  | "peak"
  | "receipt";

export interface WrappedPeriodWindow {
  period: WrappedPeriod;
  periodKey: string;
  label: string;
  shortLabel: string;
  startKey: string;
  endKey: string;
  isClosed: boolean;
  dayCount: number;
}

export interface HourStripBin {
  hour: number;
  label: string;
  count: number;
  ratio: number; // 0..1
  isPeak: boolean;
}

export interface DayStripCell {
  dateKey: string;
  label: string;
  shortLabel: string;
  score: number;
  level: 0 | 1 | 2 | 3 | 4;
  completedReading: boolean;
  isPeak: boolean;
  isGhost: boolean;
}

export interface GenreSignal {
  genre: string;
  count: number;
  share: number; // 0..100
}

export interface SearchSignal {
  query: string;
  count: number;
}

export interface GhostBookItem {
  id: string;
  title: string;
  author: string;
  shelf: "reading" | "want-to-read";
  daysIdle: number;
  progressPercent: number;
  thumbnail: string | null;
}

export interface DualCommentary {
  nice: string;
  roast: string;
}

export interface WrappedReceiptRow {
  label: string;
  value: string;
}

export interface WrappedCard {
  id: string;
  kind: WrappedCardKind;
  palette: WrappedCardPalette;
  eyebrow: string;
  heroStat: string;
  heroSubtitle: string;
  commentaryKey: string;
  commentary: DualCommentary;
  /** Optional diagonal split comparison */
  vs?: {
    leftLabel: string;
    leftValue: number;
    leftDisplay: string;
    leftCaption: string;
    rightLabel: string;
    rightValue: number;
    rightDisplay: string;
    rightCaption: string;
  };
  /** Optional ranked bars */
  bars?: Array<{ label: string; value: number; max: number; display: string; highlight?: boolean }>;
  /** Optional secondary tag list */
  tags?: string[];
  /** Optional ghost book spotlight list */
  ghostBooks?: GhostBookItem[];
  /** Optional mascot mood hint */
  mood?: "idle" | "searching" | "excited" | "success" | "confused" | "empty";
  /** Optional badge on card */
  badge?: string;
}

export interface WrappedReceipt {
  title: string;
  subtitle: string;
  rows: WrappedReceiptRow[];
  niceTitle: string;
  niceNote: string;
  roastTitle: string;
  roastPrescription: string;
  barcodeSeed: string;
  callNumber: string;
  stamp: string;
}

export interface RabbitHoleMetrics {
  ratio: number; // browsing (searches + previews) per save
  searches: number;
  previews: number;
  saves: number;
  label: string;
}

export interface GenreDriftMetrics {
  direction: "inward" | "outward" | "balanced";
  uniqueGenres: number;
  dominantShare: number;
  label: string;
}

export interface WrappedDeck {
  window: WrappedPeriodWindow;
  readerTier: ReaderTier;
  tierLabel: string;
  tierDescription: string;
  activityHash: string;
  activityScore: number;
  meetsHomeThreshold: boolean;
  totals: {
    activeDays: number;
    completedDays: number;
    pagesLogged: number;
    dwellMinutes: number;
    searchCount: number;
    previewCount: number;
    shelfChangeCount: number;
    progressLogCount: number;
    totalEvents: number;
    libraryBooks: number;
    readingCount: number;
    wantCount: number;
    finishedCount: number;
    favouriteCount: number;
    notesCount: number;
    currentStreak: number;
    longestStreak: number;
    longestSilenceDays: number;
  };
  hourStrip: HourStripBin[];
  peakHour: number | null;
  peakPersona: string;
  dayStrip: DayStripCell[];
  mostActiveDay: DayStripCell | null;
  quietestDay: DayStripCell | null;
  topGenres: GenreSignal[];
  topSearches: SearchSignal[];
  ghostBooks: GhostBookItem[];
  stalledCount: number;
  rabbitHole: RabbitHoleMetrics;
  genreDrift: GenreDriftMetrics;
  readingTexture: string;
  commentaryByKey: Record<string, DualCommentary>;
  cards: WrappedCard[];
  receipt: WrappedReceipt;
}

export interface ShelfDiagnosis {
  shelfName: string;
  totalBooks: number;
  finishedCount: number;
  readingCount: number;
  wantCount: number;
  stalledCount: number;
  completionRate: number;
  topGenre: string | null;
  verdictTitle: Record<WrappedTone, string>;
  verdictLine: Record<WrappedTone, string>;
  ghostBooks: GhostBookItem[];
  avgProgress: number;
  badge: string;
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

function addDays(date: Date, delta: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + delta);
  return copy;
}

function startOfWeekSunday(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() - copy.getDay());
  return copy;
}

function daysBetween(olderIso: string | null | undefined, refDate: Date): number {
  if (!olderIso) return 0;
  const dt = new Date(olderIso);
  if (Number.isNaN(dt.getTime())) return 0;
  const diff = refDate.getTime() - dt.getTime();
  return Math.max(0, Math.floor(diff / 86_400_000));
}

function fnv1aHex(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function formatHourLabel(hour: number): string {
  if (hour === 0) return "12a";
  if (hour < 12) return `${hour}a`;
  if (hour === 12) return "12p";
  return `${hour - 12}p`;
}

function capitalizeGenre(raw: string): string {
  const cleaned = raw.split(/[/,&]/)[0]?.trim() || raw.trim();
  if (!cleaned) return "";
  return cleaned
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ""))
    .join(" ");
}

function personaForHour(hour: number | null): string {
  if (hour === null) return "Quiet Browser";
  if (hour >= 0 && hour < 5) return "Midnight Chapter Owl";
  if (hour >= 5 && hour < 9) return "Dawn Page Turner";
  if (hour >= 9 && hour < 13) return "Morning Margin Maker";
  if (hour >= 13 && hour < 17) return "Afternoon Stack Drifter";
  if (hour >= 17 && hour < 21) return "Prime-Time Bookworm";
  return "Late-Night Shelf Lurker";
}

function formatDwell(minutes: number): string {
  if (minutes < 1) return "0m";
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/**
 * Resolves the date bounds and readable labels for a `week`, `month`, or `year` window.
 */
export function resolvePeriodWindow(
  period: WrappedPeriod,
  anchorDate: Date = new Date(),
  now: Date = new Date()
): WrappedPeriodWindow {
  const todayKey = formatDateKey(now);

  if (period === "week") {
    const start = startOfWeekSunday(anchorDate);
    const end = addDays(start, 6);
    const startKey = formatDateKey(start);
    const endKey = formatDateKey(end);
    const weekOfYear = Math.ceil(
      ((start.getTime() - new Date(start.getFullYear(), 0, 1).getTime()) / 86_400_000 + 1) / 7
    );
    const periodKey = `${start.getFullYear()}-W${String(weekOfYear).padStart(2, "0")}`;
    const label = `${MONTH_SHORT[start.getMonth()]} ${start.getDate()} – ${MONTH_SHORT[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    return {
      period,
      periodKey,
      label,
      shortLabel: `Wk ${weekOfYear} · ${MONTH_SHORT[start.getMonth()]} ${start.getDate()}`,
      startKey,
      endKey,
      isClosed: endKey < todayKey,
      dayCount: 7,
    };
  }

  if (period === "month") {
    const start = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const end = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0);
    const startKey = formatDateKey(start);
    const endKey = formatDateKey(end);
    const periodKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`;
    return {
      period,
      periodKey,
      label: `${MONTH_FULL[start.getMonth()]} ${start.getFullYear()}`,
      shortLabel: `${MONTH_SHORT[start.getMonth()]} ${start.getFullYear()}`,
      startKey,
      endKey,
      isClosed: endKey < todayKey,
      dayCount: end.getDate(),
    };
  }

  const year = anchorDate.getFullYear();
  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31);
  const startKey = formatDateKey(start);
  const endKey = formatDateKey(end);
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return {
    period: "year",
    periodKey: String(year),
    label: `${year} Reading Wrapped`,
    shortLabel: `${year}`,
    startKey,
    endKey,
    isClosed: endKey < todayKey,
    dayCount: isLeap ? 366 : 365,
  };
}

/**
 * Generates selectable windows (active + closed past periods) for the Account vault & switcher.
 */
export function getAvailablePeriodWindows(
  period: WrappedPeriod,
  now: Date = new Date()
): WrappedPeriodWindow[] {
  const count = period === "week" ? 6 : period === "month" ? 6 : 3;
  const windows: WrappedPeriodWindow[] = [];
  for (let i = 0; i < count; i += 1) {
    let anchor: Date;
    if (period === "week") {
      anchor = addDays(now, -i * 7);
    } else if (period === "month") {
      anchor = new Date(now.getFullYear(), now.getMonth() - i, 15);
    } else {
      anchor = new Date(now.getFullYear() - i, 6, 1);
    }
    windows.push(resolvePeriodWindow(period, anchor, now));
  }
  return windows;
}

export function resolveWindowByKey(
  period: WrappedPeriod,
  periodKey?: string | null,
  now: Date = new Date()
): WrappedPeriodWindow {
  if (!periodKey) return resolvePeriodWindow(period, now, now);
  const candidates = getAvailablePeriodWindows(period, now);
  const exact = candidates.find((w) => w.periodKey === periodKey);
  if (exact) return exact;

  if (period === "month" && /^\d{4}-\d{2}$/.test(periodKey)) {
    const [y, m] = periodKey.split("-").map(Number);
    return resolvePeriodWindow("month", new Date(y, m - 1, 15), now);
  }
  if (period === "year" && /^\d{4}$/.test(periodKey)) {
    return resolvePeriodWindow("year", new Date(Number(periodKey), 6, 1), now);
  }
  return resolvePeriodWindow(period, now, now);
}

const TIER_META: Record<ReaderTier, { label: string; description: string }> = {
  explorer: {
    label: "Shelf Explorer",
    description: "Curious browser charting new authors, moods, and genres.",
  },
  steady: {
    label: "Steady Reader",
    description: "Quietly consistent pages and a dependable reading rhythm.",
  },
  curator: {
    label: "Taste Curator",
    description: "Sharp eye for shelves, notes, favourites, and book pairings.",
  },
  power: {
    label: "Power Bibliophile",
    description: "High velocity, long streaks, and deep stack mastery.",
  },
};

function computeReaderTier(totals: WrappedDeck["totals"]): ReaderTier {
  const powerScore =
    totals.pagesLogged / 20 +
    totals.activeDays * 4 +
    totals.currentStreak * 3 +
    totals.finishedCount * 10 +
    totals.dwellMinutes / 10;

  if (powerScore >= 85 || totals.finishedCount >= 6 || totals.pagesLogged >= 1200) {
    return "power";
  }
  if (
    totals.libraryBooks >= 8 ||
    totals.favouriteCount >= 4 ||
    totals.notesCount >= 3 ||
    totals.shelfChangeCount >= 5
  ) {
    return "curator";
  }
  if (
    totals.completedDays >= 2 ||
    totals.currentStreak >= 2 ||
    totals.pagesLogged >= 40 ||
    totals.dwellMinutes >= 15
  ) {
    return "steady";
  }
  return "explorer";
}

function buildGhostBooks(
  entries: ShelfBookEntry[],
  refDate: Date,
  limit = 4
): GhostBookItem[] {
  const list: GhostBookItem[] = [];
  for (const entry of entries) {
    if (entry.shelf === "finished") continue;
    const daysIdle = daysBetween(entry.updatedAt || entry.addedAt, refDate);
    const total = entry.progress.totalPages;
    const pct =
      total && total > 0
        ? Math.min(100, Math.round((entry.progress.currentPage / total) * 100))
        : 0;

    const isStalledReading =
      entry.shelf === "reading" && (daysIdle >= 7 || (pct < 20 && daysIdle >= 4));
    const isDustyWant = entry.shelf === "want-to-read" && daysIdle >= 14;

    if (isStalledReading || isDustyWant) {
      list.push({
        id: entry.book.id,
        title: entry.book.title,
        author: entry.book.authors[0] || "Unknown author",
        shelf: entry.shelf,
        daysIdle,
        progressPercent: pct,
        thumbnail: entry.book.coverUrl || entry.book.openLibraryCoverUrl || null,
      });
    }
  }

  return list
    .sort((a, b) => {
      // Prioritize stalled currently-reading books first, then longest idle
      if (a.shelf !== b.shelf) return a.shelf === "reading" ? -1 : 1;
      return b.daysIdle - a.daysIdle;
    })
    .slice(0, limit);
}

/**
 * Computes longest reading silence and streaks inside the active window.
 */
function analyzeWindowStreaks(
  cells: DayStripCell[]
): { currentStreak: number; longestStreak: number; longestSilenceDays: number } {
  let longestStreak = 0;
  let running = 0;
  let longestSilence = 0;
  let silence = 0;
  let sawActive = false;

  for (const cell of cells) {
    const active = cell.completedReading || cell.score > 0;
    if (active) {
      sawActive = true;
      running += 1;
      if (running > longestStreak) longestStreak = running;
      silence = 0;
    } else {
      running = 0;
      if (sawActive) {
        silence += 1;
        if (silence > longestSilence) longestSilence = silence;
      }
    }
  }

  let currentStreak = 0;
  for (let i = cells.length - 1; i >= 0; i -= 1) {
    const cell = cells[i];
    if (cell.completedReading || cell.score > 0) currentStreak += 1;
    else if (currentStreak > 0) break;
  }

  return { currentStreak, longestStreak, longestSilenceDays: longestSilence };
}

/**
 * Main deterministic Wrapped deck builder (zero LLM calls).
 */
export function buildWrappedDeck(
  period: WrappedPeriod,
  storeState: Pick<ReaderStoreData, "shelves" | "favourites" | "schedule" | "notes">,
  activityDays: ActivityDayDoc[],
  options?: {
    window?: WrappedPeriodWindow;
    periodKey?: string;
    now?: Date;
  }
): WrappedDeck {
  const now = options?.now ?? new Date();
  const window =
    options?.window ?? resolveWindowByKey(period, options?.periodKey ?? null, now);

  const dayMap = new Map<string, ActivityDayDoc>();
  for (const d of activityDays) {
    if (d.dateKey >= window.startKey && d.dateKey <= window.endKey) {
      dayMap.set(d.dateKey, d);
    }
  }

  const completedSet = new Set(
    (storeState.schedule?.completedDates ?? []).filter(
      (k) => k >= window.startKey && k <= window.endKey
    )
  );

  // Aggregate telemetry totals + hour/genre/query distributions
  let searchCount = 0;
  let previewCount = 0;
  let progressLogCount = 0;
  let shelfChangeCount = 0;
  let pagesDelta = 0;
  let dwellSec = 0;
  const hourBuckets = new Array<number>(24).fill(0);
  const genreCounts = new Map<string, number>();
  const queryCounts = new Map<string, number>();

  for (const day of dayMap.values()) {
    searchCount += day.searchCount;
    previewCount += day.previewCount;
    progressLogCount += day.progressLogCount;
    shelfChangeCount += day.shelfChangeCount;
    pagesDelta += day.pagesDelta;
    dwellSec += day.dwellSec;

    for (const [h, v] of Object.entries(day.hourlyCounts)) {
      const idx = Number.parseInt(h, 10);
      if (idx >= 0 && idx <= 23) hourBuckets[idx] += v;
    }
    for (const [g, v] of Object.entries(day.topGenres)) {
      const label = capitalizeGenre(g);
      if (label) genreCounts.set(label, (genreCounts.get(label) ?? 0) + v);
    }
    for (const [q, v] of Object.entries(day.topQueries)) {
      if (q) queryCounts.set(q, (queryCounts.get(q) ?? 0) + v);
    }
  }

  // Enrich genre signal gently from the reader's actual library shelves & favourites
  const shelfEntries = Object.values(storeState.shelves ?? {});
  const readingEntries = shelfEntries.filter((e) => e.shelf === "reading");
  const wantEntries = shelfEntries.filter((e) => e.shelf === "want-to-read");
  const finishedEntries = shelfEntries.filter((e) => e.shelf === "finished");
  const favList = Object.values(storeState.favourites ?? {});

  for (const entry of shelfEntries) {
    for (const cat of entry.book.categories?.slice(0, 2) ?? []) {
      const label = capitalizeGenre(cat);
      if (label) genreCounts.set(label, (genreCounts.get(label) ?? 0) + 1);
    }
  }
  for (const fav of favList) {
    for (const cat of fav.categories?.slice(0, 1) ?? []) {
      const label = capitalizeGenre(cat);
      if (label) genreCounts.set(label, (genreCounts.get(label) ?? 0) + 1);
    }
  }

  const totalGenreWeight = Array.from(genreCounts.values()).reduce((a, b) => a + b, 0) || 1;
  const topGenres: GenreSignal[] = Array.from(genreCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([genre, count]) => ({
      genre,
      count,
      share: Math.round((count / totalGenreWeight) * 100),
    }));

  const topSearches: SearchSignal[] = Array.from(queryCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([query, count]) => ({ query, count }));

  // Build hour strip
  const maxHour = Math.max(...hourBuckets, 0);
  let peakHour: number | null = null;
  if (maxHour > 0) {
    peakHour = hourBuckets.indexOf(maxHour);
  }
  const hourStrip: HourStripBin[] = hourBuckets.map((count, hour) => ({
    hour,
    label: formatHourLabel(hour),
    count,
    ratio: maxHour > 0 ? count / maxHour : 0,
    isPeak: peakHour === hour && count > 0,
  }));
  const peakPersona = personaForHour(peakHour);

  // Build day strip (for year, downsample to 52 weekly bins or keep full days for streak calc)
  const startDate = parseDateKey(window.startKey);
  const fullDayCells: DayStripCell[] = [];
  let maxDayScore = 0;
  let activeDays = 0;

  for (let i = 0; i < window.dayCount; i += 1) {
    const dt = addDays(startDate, i);
    const dk = formatDateKey(dt);
    const doc = dayMap.get(dk);
    const completed = completedSet.has(dk);
    const rawScore =
      (completed ? 8 : 0) +
      (doc?.progressLogCount ?? 0) * 5 +
      (doc?.shelfChangeCount ?? 0) * 3 +
      (doc?.previewCount ?? 0) * 2 +
      (doc?.searchCount ?? 0) +
      Math.floor((doc?.dwellSec ?? 0) / 120);

    if (rawScore > maxDayScore) maxDayScore = rawScore;
    if (rawScore > 0 || completed) activeDays += 1;

    fullDayCells.push({
      dateKey: dk,
      label: `${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}`,
      shortLabel: period === "week" ? DAY_SHORT[dt.getDay()] : String(dt.getDate()),
      score: rawScore,
      level: 0,
      completedReading: completed,
      isPeak: false,
      isGhost: false,
    });
  }

  for (const cell of fullDayCells) {
    if (cell.score === 0) cell.level = 0;
    else if (maxDayScore <= 1) cell.level = 2;
    else {
      const ratio = cell.score / maxDayScore;
      cell.level = ratio >= 0.75 ? 4 : ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : 1;
    }
  }

  let mostActiveDay: DayStripCell | null = null;
  let quietestDay: DayStripCell | null = null;
  if (maxDayScore > 0) {
    const peakCell = fullDayCells.reduce((best, c) => (c.score > best.score ? c : best), fullDayCells[0]);
    peakCell.isPeak = true;
    mostActiveDay = peakCell;
  }

  // Only consider days up to today for ghost trough
  const todayKey = formatDateKey(now);
  const pastCells = fullDayCells.filter((c) => c.dateKey <= todayKey);
  if (pastCells.length >= 3 && activeDays >= 1) {
    const trough = pastCells.reduce((low, c) => (c.score < low.score ? c : low), pastCells[0]);
    if (trough.score === 0) {
      trough.isGhost = true;
      quietestDay = trough;
    }
  }

  const streakStats = analyzeWindowStreaks(pastCells.length > 0 ? pastCells : fullDayCells);

  // Compress year view strip into 52 crisp weekly buckets for visual display
  const dayStrip: DayStripCell[] =
    period === "year"
      ? Array.from({ length: 52 }, (_, wIdx) => {
          const slice = fullDayCells.slice(wIdx * 7, wIdx * 7 + 7);
          const sum = slice.reduce((acc, c) => acc + c.score, 0);
          const maxWeekSum = 40;
          const level =
            sum === 0
              ? 0
              : sum >= maxWeekSum * 0.75
              ? 4
              : sum >= maxWeekSum * 0.45
              ? 3
              : sum >= maxWeekSum * 0.2
              ? 2
              : 1;
          const first = slice[0];
          const dt = first ? parseDateKey(first.dateKey) : startDate;
          return {
            dateKey: first?.dateKey ?? window.startKey,
            label: `Wk ${wIdx + 1} · ${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}`,
            shortLabel: MONTH_SHORT[dt.getMonth()][0],
            score: sum,
            level: level as 0 | 1 | 2 | 3 | 4,
            completedReading: slice.some((c) => c.completedReading),
            isPeak: slice.some((c) => c.isPeak),
            isGhost: slice.every((c) => c.score === 0) && Boolean(first && first.dateKey <= todayKey),
          };
        })
      : fullDayCells;

  // Estimate fallback pages if no activity telemetry yet for older library entries
  const notesInWindow = (storeState.notes ?? []).filter(
    (n) => n.createdAt.slice(0, 10) >= window.startKey && n.createdAt.slice(0, 10) <= window.endKey
  );
  const shelfPages =
    pagesDelta > 0
      ? pagesDelta
      : completedSet.size * Math.max(15, storeState.schedule?.dailyTarget || 20);

  const dwellMinutes = Math.round((dwellSec / 60) * 10) / 10;
  const totalEvents = searchCount + previewCount + progressLogCount + shelfChangeCount;

  const totals: WrappedDeck["totals"] = {
    activeDays,
    completedDays: completedSet.size,
    pagesLogged: shelfPages,
    dwellMinutes,
    searchCount,
    previewCount,
    shelfChangeCount,
    progressLogCount,
    totalEvents,
    libraryBooks: shelfEntries.length,
    readingCount: readingEntries.length,
    wantCount: wantEntries.length,
    finishedCount: finishedEntries.length,
    favouriteCount: favList.length,
    notesCount: notesInWindow.length || (storeState.notes?.length ?? 0),
    currentStreak: streakStats.currentStreak,
    longestStreak: streakStats.longestStreak,
    longestSilenceDays: streakStats.longestSilenceDays,
  };

  const readerTier = computeReaderTier(totals);
  const tierMeta = TIER_META[readerTier];
  const ghostBooks = buildGhostBooks(shelfEntries, now, 4);
  const stalledCount = ghostBooks.length;

  const activityScore =
    totals.pagesLogged * 0.2 +
    totals.totalEvents * 2 +
    totals.completedDays * 6 +
    totals.shelfChangeCount * 2 +
    Math.round(totals.dwellMinutes);

  const hashSeed = [
    window.periodKey,
    readerTier,
    totals.activeDays,
    Math.floor(totals.pagesLogged / 10),
    totals.searchCount,
    totals.previewCount,
    totals.shelfChangeCount,
    totals.completedDays,
    totals.finishedCount,
    totals.wantCount,
    stalledCount,
    topGenres[0]?.genre ?? "none",
    peakHour ?? -1,
  ].join("|");
  const activityHash = fnv1aHex(hashSeed);

  const meetsHomeThreshold =
    totals.totalEvents >= 4 ||
    totals.completedDays >= 2 ||
    totals.libraryBooks >= 2 ||
    totals.pagesLogged >= 20;

  // Deterministic Nice / Roast commentary bank
  const topGenreName = topGenres[0]?.genre ?? "mystery reads";
  const topQueryName = topSearches[0]?.query ?? null;
  const peakHourText = peakHour !== null ? formatHourLabel(peakHour) : "later today";
  const topGhost = ghostBooks[0];

  const commentaryByKey: Record<string, DualCommentary> = {
    cover: {
      nice:
        totals.pagesLogged > 0
          ? `${totals.pagesLogged.toLocaleString()} pages in motion across ${totals.activeDays} active ${totals.activeDays === 1 ? "day" : "days"}. Warm, steady momentum.`
          : `You opened JawaShelf with curious energy — ${totals.libraryBooks} ${totals.libraryBooks === 1 ? "book" : "books"} waiting for their next chapter.`,
      roast:
        totals.wantCount > totals.finishedCount * 2 + 1
          ? `Bold strategy collecting ${totals.wantCount} Want-to-Read titles and calling it cardio.`
          : `${totals.pagesLogged.toLocaleString()} pages logged. Your bookmark has officially clocked more overtime than you.`,
    },
    vs: {
      nice:
        totals.readingCount + totals.finishedCount >= totals.wantCount
          ? `You're actually reading what you pick — a rare, admirable balance on any bookshelf.`
          : `A healthy curiosity pipeline. Every saved book is a future cozy evening waiting to happen.`,
      roast:
        totals.wantCount > totals.readingCount + totals.finishedCount
          ? `Want-to-Read is winning by a landslide. You are running a literary hoarding operation.`
          : `${totals.previewCount} previews vs ${totals.progressLogCount} progress logs. Window shopping is still shopping.`,
    },
    hours: {
      nice:
        peakHour !== null
          ? `Peak hour: ${peakHourText}. You've found your golden reading window — protect it.`
          : `Still mapping your favorite reading hour. Drop by whenever the day quiets down.`,
      roast:
        peakHour !== null && (peakHour >= 23 || peakHour <= 3)
          ? `Peak hour: ${peakHourText}. Sleep is a fictional concept to you, apparently.`
          : `Peak hour: ${peakHourText}. Procrastinating productively since page one.`,
    },
    streak: {
      nice:
        totals.longestStreak >= 3
          ? `${totals.longestStreak} days in a row without breaking the chain. Quiet discipline looks good on you.`
          : `${totals.activeDays} active ${totals.activeDays === 1 ? "day" : "days"} logged this ${period}. Showing up is half the chapter.`,
      roast:
        totals.longestSilenceDays >= 3
          ? `${totals.longestSilenceDays} days of radio silence. Even your library card sent a wellness check.`
          : `Consistency score: vibes-based. Still better than zero.`,
    },
    signals: {
      nice: topQueryName
        ? `Drawn to ${topGenreName} and searching "${topQueryName}" — your taste has a clear signature.`
        : `${topGenreName} sits at the heart of your shelf right now. Cozy, focused curation.`,
      roast: topQueryName
        ? `Top search: "${topQueryName}". We're not judging, we're just filing it under "very specific mood".`
        : `${topGenreName} again? Variety called and asked if you're okay.`,
    },
    ghost: {
      nice: topGhost
        ? `"${topGhost.title}" is patiently holding your spot. Even ten pages tonight counts.`
        : `Zero ghosted books in sight. Every chapter got the attention it deserved.`,
      roast: topGhost
        ? `"${topGhost.title}" has been staring at the ceiling for ${topGhost.daysIdle} days. Text it back.`
        : `No ghosted books yet — suspiciously responsible behavior.`,
    },
    peak: {
      nice: mostActiveDay
        ? `${mostActiveDay.label} was your signature reading day — ${formatDwell(totals.dwellMinutes)} spent browsing & logging this ${period}.`
        : `Every quiet session adds up into a shelf worth keeping.`,
      roast: mostActiveDay
        ? `${mostActiveDay.label} was chaotic. You had one burst of ambition and immediately rested.`
        : `Not a single chaotic spike yet. Try a rainy Sunday and some tea.`,
    },
  };

  // Build adaptive card deck
  const cards: WrappedCard[] = [
    {
      id: "cover",
      kind: "cover",
      palette: "aubergine",
      eyebrow: `JawaShelf · ${window.shortLabel}`,
      heroStat:
        totals.pagesLogged > 0
          ? totals.pagesLogged.toLocaleString()
          : `${totals.totalEvents || totals.libraryBooks}`,
      heroSubtitle:
        totals.pagesLogged > 0
          ? "pages in motion this " + period
          : totals.totalEvents > 0
          ? "reading moments logged"
          : "books sitting on your shelf",
      commentaryKey: "cover",
      commentary: commentaryByKey.cover,
      badge: tierMeta.label,
      mood: readerTier === "power" ? "excited" : "success",
    },
    {
      id: "vs",
      kind: "vs",
      palette: "fig",
      eyebrow: "Shelf balance",
      heroStat: `${totals.readingCount + totals.finishedCount} vs ${totals.wantCount}`,
      heroSubtitle: "active & finished vs want-to-read",
      commentaryKey: "vs",
      commentary: commentaryByKey.vs,
      vs:
        totals.previewCount + totals.searchCount >= 3 && totals.wantCount === 0
          ? {
              leftLabel: "Browsing",
              leftValue: totals.searchCount + totals.previewCount,
              leftDisplay: String(totals.searchCount + totals.previewCount),
              leftCaption: "searches & previews",
              rightLabel: "Logging",
              rightValue: totals.progressLogCount + totals.completedDays,
              rightDisplay: String(totals.progressLogCount + totals.completedDays),
              rightCaption: "progress & streak days",
            }
          : {
              leftLabel: "Read / Reading",
              leftValue: totals.readingCount + totals.finishedCount,
              leftDisplay: String(totals.readingCount + totals.finishedCount),
              leftCaption: `${totals.finishedCount} finished, ${totals.readingCount} active`,
              rightLabel: "Want to Read",
              rightValue: totals.wantCount,
              rightDisplay: String(totals.wantCount),
              rightCaption: "waiting on your bedside stack",
            },
      mood: "searching",
    },
    {
      id: "hours",
      kind: "hours",
      palette: "apricot",
      eyebrow: "When you read",
      heroStat: peakPersona,
      heroSubtitle:
        peakHour !== null
          ? `Peak activity around ${peakHourText}`
          : "Hourly rhythm builds as you browse & log",
      commentaryKey: "hours",
      commentary: commentaryByKey.hours,
      mood: peakHour !== null && (peakHour >= 22 || peakHour <= 4) ? "searching" : "idle",
    },
    {
      id: "streak",
      kind: "streak",
      palette: "sage",
      eyebrow: "Reading rhythm",
      heroStat: `${totals.longestStreak} ${totals.longestStreak === 1 ? "day" : "days"}`,
      heroSubtitle: `longest run in this ${period} · ${totals.activeDays}/${window.dayCount} active`,
      commentaryKey: "streak",
      commentary: commentaryByKey.streak,
      badge: totals.longestSilenceDays >= 3 ? `${totals.longestSilenceDays}d quiet gap` : "On pace",
      mood: totals.longestStreak >= 3 ? "excited" : "idle",
    },
  ];

  // Top genre / search signal card
  if (topGenres.length > 0 || topSearches.length > 0) {
    const maxGenre = topGenres[0]?.count || 1;
    cards.push({
      id: "signals",
      kind: "signals",
      palette: "plum",
      eyebrow: "Your top signals",
      heroStat: topGenres[0]?.genre ?? topSearches[0]?.query ?? "Eclectic",
      heroSubtitle: topGenres[0]
        ? `${topGenres[0].share}% of your shelf & activity signal`
        : "most searched vibe this " + period,
      commentaryKey: "signals",
      commentary: commentaryByKey.signals,
      bars: topGenres.slice(0, 4).map((g) => ({
        label: g.genre,
        value: g.count,
        max: maxGenre,
        display: `${g.share}%`,
      })),
      tags: topSearches.slice(0, 4).map((s) => s.query),
      mood: "success",
    });
  }

  // Ghost / stalled books card (only when relevant or as clean bill of health)
  cards.push({
    id: "ghost",
    kind: "ghost",
    palette: "paper",
    eyebrow: ghostBooks.length > 0 ? "Ghosted books" : "Shelf check",
    heroStat: ghostBooks.length > 0 ? `${ghostBooks.length}` : "0",
    heroSubtitle:
      ghostBooks.length > 0
        ? `stalled ${ghostBooks.length === 1 ? "book" : "books"} waiting for a comeback`
        : "ghosted books on your shelf",
    commentaryKey: "ghost",
    commentary: commentaryByKey.ghost,
    ghostBooks,
    mood: ghostBooks.length > 0 ? "confused" : "success",
  });

  // Most active day / dwell highlight
  if (mostActiveDay || totals.dwellMinutes >= 1) {
    cards.push({
      id: "peak",
      kind: "peak",
      palette: "fig",
      eyebrow: `Most active day`,
      heroStat: mostActiveDay ? mostActiveDay.label : formatDwell(totals.dwellMinutes),
      heroSubtitle: mostActiveDay
        ? `${formatDwell(totals.dwellMinutes)} active time · ${totals.previewCount} previews · ${totals.searchCount} searches`
        : `spent exploring JawaShelf this ${period}`,
      commentaryKey: "peak",
      commentary: commentaryByKey.peak,
      mood: "excited",
    });
  }

  // Original JawaShelf metrics: Rabbit-Hole Ratio, Genre Drift, Reading Texture
  const savesCount = Math.max(1, totals.shelfChangeCount || totals.libraryBooks || 1);
  const browsingTotal = totals.searchCount + totals.previewCount;
  const rabbitRatio = Math.round((browsingTotal / savesCount) * 10) / 10;
  const rabbitHole: RabbitHoleMetrics = {
    ratio: rabbitRatio,
    searches: totals.searchCount,
    previews: totals.previewCount,
    saves: totals.shelfChangeCount || totals.libraryBooks,
    label:
      rabbitRatio >= 4
        ? "Spiral Curated"
        : rabbitRatio >= 1.5
        ? "Wandering Eye"
        : "Decisive Picker",
  };

  const uniqueGenres = genreCounts.size;
  const dominantShare = topGenres[0]?.share ?? 0;
  const genreDrift: GenreDriftMetrics =
    dominantShare >= 55 || uniqueGenres <= 1
      ? {
          direction: "inward",
          uniqueGenres,
          dominantShare,
          label: "Inward Drift",
        }
      : uniqueGenres >= 4 && dominantShare <= 40
      ? {
          direction: "outward",
          uniqueGenres,
          dominantShare,
          label: "Outward Drift",
        }
      : {
          direction: "balanced",
          uniqueGenres,
          dominantShare,
          label: "Measured Drift",
        };

  const textureFirst =
    totals.pagesLogged >= 200
      ? "Ink"
      : rabbitRatio >= 3
      ? "Candlelit"
      : genreDrift.direction === "inward"
      ? "Velvet"
      : "Paper";
  const textureSecond =
    totals.longestStreak >= 4
      ? "Cadence"
      : totals.searchCount >= 3
      ? "Spiral"
      : totals.finishedCount >= 1
      ? "Harvest"
      : "Marginalia";
  const readingTexture = `${textureFirst} ${textureSecond}`;

  const genreCode = (topGenres[0]?.genre ?? "MIX")
    .replace(/[^A-Za-z]/g, "")
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, "X");
  const callNumber = `JWS-${window.periodKey} · ${genreCode}-${activityHash.slice(0, 4).toUpperCase()}`;

  // Ex-Libris Library Borrow Ledger Summary Card (always last!)
  const receipt: WrappedReceipt = {
    title: "EX LIBRIS",
    subtitle: `${window.period.toUpperCase()} BORROW LEDGER · ${window.shortLabel.toUpperCase()}`,
    stamp: window.isClosed ? "ARCHIVED FOLIO" : "ACTIVE FOLIO",
    barcodeSeed: activityHash,
    callNumber,
    rows: [
      { label: "Reader tier", value: tierMeta.label },
      { label: "Texture", value: readingTexture },
      { label: "Rabbit-hole", value: `${rabbitRatio}× · ${rabbitHole.label}` },
      { label: "Genre drift", value: `${genreDrift.label} (${uniqueGenres})` },
      { label: "Active days", value: `${totals.activeDays}/${window.dayCount}` },
      { label: "Pages logged", value: totals.pagesLogged.toLocaleString() },
      { label: "Active time", value: formatDwell(totals.dwellMinutes) },
      { label: "Top genre", value: topGenres[0]?.genre ?? "Mixed" },
      { label: "Peak hour", value: peakHour !== null ? peakHourText : "—" },
      { label: "Unfinished", value: String(stalledCount) },
    ],
    niceTitle: tierMeta.label,
    niceNote:
      totals.finishedCount > 0
        ? `Closed ${totals.finishedCount} ${totals.finishedCount === 1 ? "volume" : "volumes"} with a ${readingTexture.toLowerCase()} rhythm.`
        : `A warm, unhurried folio — every quiet page logged here endures.`,
    roastTitle:
      stalledCount >= 2
        ? "Filed Under: Lingering Bookmarks"
        : totals.wantCount > totals.readingCount + totals.finishedCount + 1
        ? "Filed Under: Hopeful Stacks"
        : "Filed Under: Midnight Lamps",
    roastPrescription:
      stalledCount >= 2
        ? `Note from the desk: give "${topGhost?.title ?? "your oldest bookmark"}" ten quiet pages before shelving another.`
        : totals.wantCount > totals.readingCount + totals.finishedCount + 1
        ? "Note from the desk: finish one volume already beside the bed before adding to the queue."
        : "Note from the desk: rest your eyes, refill your tea, and mark the chapter.",
  };

  cards.push({
    id: "receipt",
    kind: "receipt",
    palette: "aubergine",
    eyebrow: "Ex-Libris Ledger",
    heroStat: tierMeta.label,
    heroSubtitle: window.label,
    commentaryKey: "cover",
    commentary: {
      nice: receipt.niceNote,
      roast: receipt.roastPrescription,
    },
    mood: "success",
  });

  return {
    window,
    readerTier,
    tierLabel: tierMeta.label,
    tierDescription: tierMeta.description,
    activityHash,
    activityScore,
    meetsHomeThreshold,
    totals,
    hourStrip,
    peakHour,
    peakPersona,
    dayStrip,
    mostActiveDay,
    quietestDay,
    topGenres,
    topSearches,
    ghostBooks,
    stalledCount,
    rabbitHole,
    genreDrift,
    readingTexture,
    commentaryByKey,
    cards,
    receipt,
  };
}

/**
 * Compact shelf-scoped diagnosis for Bookshelves / MyLibraryView.
 */
export function buildShelfDiagnosis(
  shelfName: string,
  entries: ShelfBookEntry[],
  now: Date = new Date()
): ShelfDiagnosis {
  const totalBooks = entries.length;
  const finishedCount = entries.filter((e) => e.shelf === "finished").length;
  const readingCount = entries.filter((e) => e.shelf === "reading").length;
  const wantCount = entries.filter((e) => e.shelf === "want-to-read").length;
  const ghostBooks = buildGhostBooks(entries, now, 3);
  const stalledCount = ghostBooks.length;

  const genreCounts = new Map<string, number>();
  let progressSum = 0;
  let progressCount = 0;

  for (const e of entries) {
    for (const c of e.book.categories?.slice(0, 2) ?? []) {
      const label = capitalizeGenre(c);
      if (label) genreCounts.set(label, (genreCounts.get(label) ?? 0) + 1);
    }
    if (e.progress.totalPages && e.progress.totalPages > 0) {
      progressSum += Math.min(100, Math.round((e.progress.currentPage / e.progress.totalPages) * 100));
      progressCount += 1;
    }
  }

  const topGenre =
    Array.from(genreCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const completionRate =
    totalBooks > 0 ? Math.round((finishedCount / totalBooks) * 100) : 0;
  const avgProgress =
    progressCount > 0 ? Math.round(progressSum / progressCount) : 0;

  const badge =
    totalBooks === 0
      ? "Fresh Shelf"
      : stalledCount >= 2
      ? "Needs Revival"
      : completionRate >= 50
      ? "Strong Closer"
      : "In Motion";

  const topGhost = ghostBooks[0];

  return {
    shelfName,
    totalBooks,
    finishedCount,
    readingCount,
    wantCount,
    stalledCount,
    completionRate,
    topGenre,
    avgProgress,
    badge,
    ghostBooks,
    verdictTitle: {
      nice:
        totalBooks === 0
          ? "Blank canvas, big possibilities"
          : stalledCount === 0
          ? `Healthy ${shelfName.toLowerCase()} flow`
          : `${totalBooks} curated picks waiting gently`,
      roast:
        totalBooks === 0
          ? "Diagnosis: Echo chamber"
          : stalledCount >= 2
          ? "Diagnosis: Bookmark graveyard"
          : wantCount > readingCount + finishedCount
          ? "Diagnosis: Ambition > Hours"
          : "Diagnosis: Surprisingly disciplined",
    },
    verdictLine: {
      nice:
        totalBooks === 0
          ? "Add a book here and JawaShelf will track your shelf rhythm automatically."
          : topGenre
          ? `Leaning warm toward ${topGenre}${avgProgress > 0 ? ` with ${avgProgress}% average progress` : ""}.`
          : `You're keeping ${readingCount} active and ${finishedCount} finished on this shelf.`,
      roast: topGhost
        ? `"${topGhost.title}" hasn't moved in ${topGhost.daysIdle} days. Give it 10 pages before adding a new friend.`
        : totalBooks === 0
        ? "Zero books, zero judgment. For now."
        : `${totalBooks} titles on ${shelfName}. At this rate you'll finish them all right after the heat death of the universe.`,
    },
  };
}
