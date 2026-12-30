import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/router";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from "firebase/firestore";
import { firestore } from "../config/firebase";
import { useAuth } from "../service/AuthService";
import { useEditorialToast } from "../components/ui/ToastProvider";
import {
  normalizeGoogleBook,
  toBookSnapshot,
  type Book,
  type BookSnapshot,
  type RawGoogleVolume,
} from "../lib/googleBooks";
import {
  startActivityTrackerLifecycle,
  trackProgressLog,
  trackShelfChange,
} from "../lib/activityTracker";

export type ShelfType = "reading" | "want-to-read" | "finished";
export type ReadingGoalType = "pages" | "minutes";
export type BookNoteType = "note" | "quote";

export interface ReadingProgress {
  currentPage: number;
  totalPages: number | null;
}

export interface ShelfBookEntry {
  book: BookSnapshot;
  shelf: ShelfType;
  progress: ReadingProgress;
  addedAt: string;
  updatedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface ReadingSchedule {
  goalType: ReadingGoalType;
  dailyTarget: number;
  weeklyTargetDays: number;
  /** Sorted unique local YYYY-MM-DD date keys */
  completedDates: string[];
}

export interface BookNote {
  id: string;
  bookId: string;
  type: BookNoteType;
  content: string;
  pageNumber: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReaderStoreData {
  version: 2;
  shelves: Record<string, ShelfBookEntry>;
  favourites: Record<string, BookSnapshot>;
  schedule: ReadingSchedule;
  notes: BookNote[];
}

export interface CalculatedBookProgress {
  currentPage: number;
  totalPages: number | null;
  percentage: number;
  remainingPages: number | null;
  daysRemaining: number | null;
  estimatedFinishDate: string | null;
  formattedFinishDate: string | null;
}

export interface WeekScheduleDay {
  dayIndex: number; // 0 (Sun) .. 6 (Sat)
  dayShort: string;
  dayLabel: string;
  dayNumber: number;
  dateKey: string;
  completed: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface ReadingStreakSummary {
  currentDayStreak: number;
  longestDayStreak: number;
  currentWeekCompletedCount: number;
  weeklyStreak: number;
}

interface FirestoreNoteDoc {
  id: string;
  text: string;
  type?: BookNoteType;
  page?: number | null;
  createdAt: string;
  updatedAt?: string;
}

interface LibraryRecord {
  book: BookSnapshot;
  shelf: ShelfType | null;
  isFavourite: boolean;
  progress: ReadingProgress;
  addedAt: string;
  updatedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  notes: BookNote[];
}

const MINUTES_PER_PAGE = 1.2;

const DAY_SHORTS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const DAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const DEFAULT_READER_DATA: ReaderStoreData = {
  version: 2,
  shelves: {},
  favourites: {},
  schedule: {
    goalType: "pages",
    dailyTarget: 25,
    weeklyTargetDays: 5,
    completedDates: [],
  },
  notes: [],
};

export function formatLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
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

export function getDailyPagesPace(schedule: ReadingSchedule): number {
  const safeTarget = Math.max(1, Number(schedule.dailyTarget) || 1);
  if (schedule.goalType === "pages") return safeTarget;
  return Math.max(1, Math.round(safeTarget / MINUTES_PER_PAGE));
}

export function calculateBookProgress(
  currentPage: number,
  totalPages: number | null,
  dailyPagesGoal: number,
  referenceDate: Date = new Date()
): CalculatedBookProgress {
  const safeCurrent = Math.max(0, Math.floor(currentPage || 0));
  const safeTotal =
    typeof totalPages === "number" && totalPages > 0
      ? Math.floor(totalPages)
      : null;

  if (!safeTotal) {
    return {
      currentPage: safeCurrent,
      totalPages: null,
      percentage: 0,
      remainingPages: null,
      daysRemaining: null,
      estimatedFinishDate: null,
      formattedFinishDate: null,
    };
  }

  const clampedCurrent = Math.min(safeCurrent, safeTotal);
  const remainingPages = Math.max(0, safeTotal - clampedCurrent);
  const percentage = Math.min(
    100,
    Math.round((clampedCurrent / safeTotal) * 100)
  );

  if (remainingPages === 0) {
    const todayKey = formatLocalDateKey(referenceDate);
    return {
      currentPage: clampedCurrent,
      totalPages: safeTotal,
      percentage: 100,
      remainingPages: 0,
      daysRemaining: 0,
      estimatedFinishDate: todayKey,
      formattedFinishDate: "Finished",
    };
  }

  const safePace = Math.max(1, dailyPagesGoal || 20);
  const daysRemaining = Math.ceil(remainingPages / safePace);
  const finishDate = addDays(referenceDate, daysRemaining);
  const estimatedFinishDate = formatLocalDateKey(finishDate);
  const formattedFinishDate = finishDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year:
      finishDate.getFullYear() !== referenceDate.getFullYear()
        ? "numeric"
        : undefined,
  });

  return {
    currentPage: clampedCurrent,
    totalPages: safeTotal,
    percentage,
    remainingPages,
    daysRemaining,
    estimatedFinishDate,
    formattedFinishDate,
  };
}

export function getCurrentWeekSchedule(
  completedDates: string[],
  referenceDate: Date = new Date()
): WeekScheduleDay[] {
  const completedSet = new Set(completedDates);
  const todayKey = formatLocalDateKey(referenceDate);
  const sunday = startOfWeekSunday(referenceDate);

  return DAY_SHORTS.map((dayShort, index) => {
    const date = addDays(sunday, index);
    const dateKey = formatLocalDateKey(date);
    return {
      dayIndex: index,
      dayShort,
      dayLabel: DAY_LABELS[index],
      dayNumber: date.getDate(),
      dateKey,
      completed: completedSet.has(dateKey),
      isToday: dateKey === todayKey,
      isFuture: dateKey > todayKey,
    };
  });
}

export function calculateReadingStreaks(
  completedDates: string[],
  referenceDate: Date = new Date()
): ReadingStreakSummary {
  const uniqueSorted = Array.from(new Set(completedDates))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();

  const completedSet = new Set(uniqueSorted);
  const todayKey = formatLocalDateKey(referenceDate);
  const yesterdayKey = formatLocalDateKey(addDays(referenceDate, -1));

  let currentDayStreak = 0;
  let cursor: Date | null = null;
  if (completedSet.has(todayKey)) {
    cursor = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate()
    );
  } else if (completedSet.has(yesterdayKey)) {
    cursor = addDays(referenceDate, -1);
  }

  while (cursor && completedSet.has(formatLocalDateKey(cursor))) {
    currentDayStreak += 1;
    cursor = addDays(cursor, -1);
  }

  let longestDayStreak = 0;
  let running = 0;
  let prevDate: Date | null = null;
  for (const key of uniqueSorted) {
    const current = parseLocalDateKey(key);
    if (prevDate && formatLocalDateKey(addDays(prevDate, 1)) === key) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestDayStreak) longestDayStreak = running;
    prevDate = current;
  }

  const currentWeekDays = getCurrentWeekSchedule(uniqueSorted, referenceDate);
  const currentWeekCompletedCount = currentWeekDays.filter(
    (d) => d.completed
  ).length;

  const activeWeekStarts = new Set<string>();
  for (const key of uniqueSorted) {
    activeWeekStarts.add(
      formatLocalDateKey(startOfWeekSunday(parseLocalDateKey(key)))
    );
  }

  let weeklyStreak = 0;
  let weekCursor = startOfWeekSunday(referenceDate);
  if (!activeWeekStarts.has(formatLocalDateKey(weekCursor))) {
    weekCursor = addDays(weekCursor, -7);
  }
  while (activeWeekStarts.has(formatLocalDateKey(weekCursor))) {
    weeklyStreak += 1;
    weekCursor = addDays(weekCursor, -7);
  }

  return {
    currentDayStreak,
    longestDayStreak,
    currentWeekCompletedCount,
    weeklyStreak,
  };
}

function isFullBook(book: Book | BookSnapshot): book is Book {
  return "access" in book && "sale" in book;
}

function normalizeToSnapshot(book: Book | BookSnapshot): BookSnapshot {
  return isFullBook(book) ? toBookSnapshot(book) : book;
}

function generateNoteId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `note_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function toIsoString(value: unknown, fallback?: string): string {
  if (typeof value === "string" && value.length > 0) return value;
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: () => Date }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return fallback ?? new Date().toISOString();
}

function parseLibraryDoc(docId: string, raw: DocumentData): LibraryRecord {
  const bookId =
    typeof raw.bookId === "string" && raw.bookId.length > 0
      ? raw.bookId
      : docId;
  const coverUrl =
    typeof raw.coverUrl === "string"
      ? raw.coverUrl
      : typeof raw.thumbnail === "string"
      ? raw.thumbnail
      : null;

  const pageCount =
    typeof raw.pageCount === "number" && raw.pageCount > 0
      ? Math.floor(raw.pageCount)
      : null;

  const book: BookSnapshot = {
    id: bookId,
    title: typeof raw.title === "string" ? raw.title : "Untitled",
    subtitle: typeof raw.subtitle === "string" ? raw.subtitle : null,
    authors: Array.isArray(raw.authors)
      ? raw.authors.filter((a): a is string => typeof a === "string")
      : [],
    coverUrl,
    openLibraryCoverUrl:
      typeof raw.openLibraryCoverUrl === "string"
        ? raw.openLibraryCoverUrl
        : null,
    isbn13: typeof raw.isbn13 === "string" ? raw.isbn13 : null,
    isbn10: typeof raw.isbn10 === "string" ? raw.isbn10 : null,
    pageCount,
    estimatedReadingMinutes:
      typeof raw.estimatedReadingMinutes === "number"
        ? raw.estimatedReadingMinutes
        : null,
    categories: Array.isArray(raw.categories)
      ? raw.categories.filter((c): c is string => typeof c === "string")
      : [],
    averageRating:
      typeof raw.averageRating === "number" ? raw.averageRating : null,
    publishedDate:
      typeof raw.publishedDate === "string" ? raw.publishedDate : null,
    previewLink: typeof raw.previewLink === "string" ? raw.previewLink : null,
    webReaderLink:
      typeof raw.webReaderLink === "string" ? raw.webReaderLink : null,
  };

  const shelf: ShelfType | null =
    raw.shelf === "reading" ||
    raw.shelf === "want-to-read" ||
    raw.shelf === "finished"
      ? raw.shelf
      : null;

  const totalPages =
    typeof raw.totalPages === "number" && raw.totalPages > 0
      ? Math.floor(raw.totalPages)
      : pageCount;

  const currentPage =
    typeof raw.currentPage === "number" && raw.currentPage >= 0
      ? Math.floor(raw.currentPage)
      : 0;

  const nowIso = new Date().toISOString();
  const updatedAt = toIsoString(raw.updatedAt, nowIso);
  const addedAt = toIsoString(raw.addedAt, updatedAt);

  const notes: BookNote[] = Array.isArray(raw.notes)
    ? raw.notes
        .filter(
          (n): n is Record<string, unknown> =>
            Boolean(n) &&
            typeof n === "object" &&
            typeof (n as Record<string, unknown>).id === "string" &&
            (typeof (n as Record<string, unknown>).text === "string" ||
              typeof (n as Record<string, unknown>).content === "string")
        )
        .map((n) => {
          const textVal =
            typeof n.text === "string"
              ? n.text
              : typeof n.content === "string"
              ? n.content
              : "";
          const pageVal =
            typeof n.page === "number" && n.page > 0
              ? Math.floor(n.page)
              : typeof n.pageNumber === "number" && n.pageNumber > 0
              ? Math.floor(n.pageNumber)
              : null;
          const created = toIsoString(n.createdAt, updatedAt);
          return {
            id: String(n.id),
            bookId,
            type: n.type === "quote" ? "quote" : "note",
            content: textVal,
            pageNumber: pageVal,
            createdAt: created,
            updatedAt: toIsoString(n.updatedAt, created),
          };
        })
    : [];

  return {
    book,
    shelf,
    isFavourite: Boolean(raw.isFavourite),
    progress: { currentPage, totalPages },
    addedAt,
    updatedAt,
    startedAt: typeof raw.startedAt === "string" ? raw.startedAt : null,
    finishedAt: typeof raw.finishedAt === "string" ? raw.finishedAt : null,
    notes,
  };
}

function serializeBookSnapshotFields(snapshot: BookSnapshot): DocumentData {
  return {
    bookId: snapshot.id,
    title: snapshot.title,
    subtitle: snapshot.subtitle ?? null,
    authors: snapshot.authors ?? [],
    thumbnail: snapshot.coverUrl ?? null,
    coverUrl: snapshot.coverUrl ?? null,
    openLibraryCoverUrl: snapshot.openLibraryCoverUrl ?? null,
    isbn13: snapshot.isbn13 ?? null,
    isbn10: snapshot.isbn10 ?? null,
    pageCount: snapshot.pageCount ?? null,
    estimatedReadingMinutes: snapshot.estimatedReadingMinutes ?? null,
    categories: (snapshot.categories ?? []).slice(0, 3),
    averageRating: snapshot.averageRating ?? null,
    publishedDate: snapshot.publishedDate ?? null,
    previewLink: snapshot.previewLink ?? null,
    webReaderLink: snapshot.webReaderLink ?? null,
  };
}

function serializeNotesForFirestore(notes: BookNote[]): FirestoreNoteDoc[] {
  return notes.map((n) => ({
    id: n.id,
    text: n.content,
    type: n.type,
    page: n.pageNumber ?? null,
    createdAt: n.createdAt,
    updatedAt: n.updatedAt,
  }));
}

export interface CustomCloudShelf {
  id: string;
  name: string;
  description?: string;
  desc?: string;
  bookCount: number;
  createdAt?: unknown;
}

export type HydrationStatus =
  | "idle"
  | "hydrating"
  | "synced"
  | "stale"
  | "error";

export type HydrationDomain =
  | "library"
  | "favourites"
  | "schedule"
  | "customShelves";

export interface DomainHydrationState {
  status: HydrationStatus;
  hasHydratedOnce: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  isQuotaOrPermissionError: boolean;
}

export type ReaderHydrationMap = Record<HydrationDomain, DomainHydrationState>;

const INITIAL_DOMAIN_HYDRATION: DomainHydrationState = {
  status: "idle",
  hasHydratedOnce: false,
  lastSyncedAt: null,
  syncError: null,
  isQuotaOrPermissionError: false,
};

function createInitialHydrationMap(): ReaderHydrationMap {
  return {
    library: { ...INITIAL_DOMAIN_HYDRATION },
    favourites: { ...INITIAL_DOMAIN_HYDRATION },
    schedule: { ...INITIAL_DOMAIN_HYDRATION },
    customShelves: { ...INITIAL_DOMAIN_HYDRATION },
  };
}

function isQuotaOrPermissionFirestoreError(error: unknown): boolean {
  const code =
    typeof (error as { code?: unknown })?.code === "string"
      ? (error as { code: string }).code.toLowerCase()
      : "";
  return (
    code.includes("resource-exhausted") ||
    code.includes("permission-denied") ||
    code.includes("quota") ||
    code.includes("unauthenticated")
  );
}

export interface ReaderStoreContextValue {
  isHydrated: boolean;
  isSyncing: boolean;
  isAuthenticated: boolean;
  hydration: ReaderHydrationMap;
  retrySync: () => void;
  data: ReaderStoreData;

  // Shelves
  shelfCounts: {
    reading: number;
    "want-to-read": number;
    finished: number;
    total: number;
  };
  addToShelf: (book: Book | BookSnapshot, shelf: ShelfType) => boolean;
  moveToShelf: (bookId: string, shelf: ShelfType) => boolean;
  removeFromShelf: (bookId: string) => boolean;
  getShelfEntry: (bookId: string) => ShelfBookEntry | null;
  getShelfForBook: (bookId: string) => ShelfType | null;
  getBooksByShelf: (shelf: ShelfType) => ShelfBookEntry[];

  // Favourites (synced via Cloud Firestore)
  favouriteCount: number;
  toggleFavourite: (book: Book | BookSnapshot) => boolean | null;
  isFavourite: (bookId: string) => boolean;
  getFavourites: () => BookSnapshot[];

  // Progress
  updateProgress: (
    bookId: string,
    currentPage: number,
    totalPages?: number | null,
    book?: Book | BookSnapshot
  ) => boolean;
  getBookProgress: (bookId: string) => CalculatedBookProgress | null;
  totalPagesLogged: number;

  // Schedule Reading
  schedule: ReadingSchedule;
  currentWeek: WeekScheduleDay[];
  streaks: ReadingStreakSummary;
  dailyPagesPace: number;
  setDailyGoal: (
    goalType: ReadingGoalType,
    dailyTarget: number,
    weeklyTargetDays?: number
  ) => boolean;
  toggleReadingDay: (dateKey?: string) => boolean;
  markTodayRead: (pagesDelta?: number) => boolean;
  isDayCompleted: (dateKey?: string) => boolean;

  // Book Notes & Quotes
  notes: BookNote[];
  addBookNote: (
    bookId: string,
    content: string,
    options?: {
      type?: BookNoteType;
      pageNumber?: number | null;
      book?: Book | BookSnapshot;
    }
  ) => BookNote | null;
  updateBookNote: (
    noteId: string,
    updates: Partial<Pick<BookNote, "content" | "type" | "pageNumber">>
  ) => boolean;
  deleteBookNote: (noteId: string) => boolean;
  getNotesForBook: (bookId: string) => BookNote[];

  // Custom Cloud Bookshelves (users/{uid}/bookshelves/{shelfId})
  customShelves: CustomCloudShelf[];
  customShelfMembership: Record<string, string[]>;
  getCustomShelfIdsForBook: (bookId: string) => string[];
  createCustomShelf: (
    name: string,
    description?: string
  ) => Promise<string | null>;
  setBookInCustomShelf: (
    shelfId: string,
    book: Book | BookSnapshot,
    include: boolean
  ) => Promise<boolean>;
  toggleBookInCustomShelf: (
    shelfId: string,
    book: Book | BookSnapshot
  ) => Promise<boolean | null>;
  deleteCustomShelf: (shelfId: string) => Promise<boolean>;

  // Auth Gate Helper
  promptSignIn: () => void;
}

const ReaderStoreContext = createContext<ReaderStoreContextValue | null>(null);

const SSR_PLACEHOLDER_WEEK: WeekScheduleDay[] = DAY_SHORTS.map(
  (dayShort, index) => ({
    dayIndex: index,
    dayShort,
    dayLabel: DAY_LABELS[index],
    dayNumber: 0,
    dateKey: `ssr-day-${index}`,
    completed: false,
    isToday: false,
    isFuture: false,
  })
);

const SSR_PLACEHOLDER_STREAKS: ReadingStreakSummary = {
  currentDayStreak: 0,
  longestDayStreak: 0,
  currentWeekCompletedCount: 0,
  weeklyStreak: 0,
};

export function ReaderStoreProvider({ children }: { children: ReactNode }) {
  const { currentUser, authLoading } = useAuth();
  const toast = useEditorialToast();
  const router = useRouter();

  const [mounted, setMounted] = useState(false);

  // Single batched telemetry flush lifecycle (visibilitychange / pagehide / 60s dirty)
  useEffect(() => {
    return startActivityTrackerLifecycle(currentUser?.uid ?? null);
  }, [currentUser?.uid]);
  const [libraryMap, setLibraryMap] = useState<Record<string, LibraryRecord>>(
    {}
  );
  const [legacyFavMap, setLegacyFavMap] = useState<
    Record<string, BookSnapshot>
  >({});
  const [goalPrefs, setGoalPrefs] = useState<{
    goalType: ReadingGoalType;
    dailyTarget: number;
    weeklyTargetDays: number;
  }>({
    goalType: "pages",
    dailyTarget: 25,
    weeklyTargetDays: 5,
  });
  const [completedDates, setCompletedDates] = useState<string[]>([]);
  const [syncReady, setSyncReady] = useState(false);
  const [syncRevision, setSyncRevision] = useState(0);
  const [hydration, setHydration] = useState<ReaderHydrationMap>(() =>
    createInitialHydrationMap()
  );
  const listenerGenRef = useRef(0);
  const customShelvesGenRef = useRef(0);
  const prevLibraryUidRef = useRef<string | null>(null);
  const prevCustomShelvesUidRef = useRef<string | null>(null);

  const updateDomainHydration = useCallback(
    (
      domain: HydrationDomain,
      patch: Partial<DomainHydrationState>,
      expectedGen?: number,
      genRef: React.MutableRefObject<number> = listenerGenRef
    ) => {
      if (expectedGen !== undefined && genRef.current !== expectedGen) {
        return;
      }
      setHydration((prev) => ({
        ...prev,
        [domain]: { ...prev[domain], ...patch },
      }));
    },
    []
  );

  const retrySync = useCallback(() => {
    setSyncRevision((prev) => prev + 1);
  }, []);

  const lastPromptAtRef = useRef<number>(0);
  const libraryMapRef = useRef(libraryMap);
  libraryMapRef.current = libraryMap;

  const legacyFavMapRef = useRef(legacyFavMap);
  legacyFavMapRef.current = legacyFavMap;

  const completedDatesRef = useRef(completedDates);
  completedDatesRef.current = completedDates;

  const goalPrefsRef = useRef(goalPrefs);
  goalPrefsRef.current = goalPrefs;

  const uid: string | null = currentUser?.uid ?? null;
  const activeUidRef = useRef<string | null>(uid);
  activeUidRef.current = uid;
  const isAuthenticated = Boolean(uid);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Subscribe to Cloud Firestore under users/{uid} with live onSnapshot sync
  useEffect(() => {
    const gen = ++listenerGenRef.current;
    const uidChanged = prevLibraryUidRef.current !== uid;
    prevLibraryUidRef.current = uid;

    if (!uid || !firestore) {
      libraryMapRef.current = {};
      legacyFavMapRef.current = {};
      goalPrefsRef.current = {
        goalType: "pages",
        dailyTarget: 25,
        weeklyTargetDays: 5,
      };
      completedDatesRef.current = [];
      setLibraryMap({});
      setLegacyFavMap({});
      setGoalPrefs({
        goalType: "pages",
        dailyTarget: 25,
        weeklyTargetDays: 5,
      });
      setCompletedDates([]);
      setHydration({
        library: {
          ...INITIAL_DOMAIN_HYDRATION,
          status: authLoading ? "hydrating" : "idle",
        },
        favourites: {
          ...INITIAL_DOMAIN_HYDRATION,
          status: authLoading ? "hydrating" : "idle",
        },
        schedule: {
          ...INITIAL_DOMAIN_HYDRATION,
          status: authLoading ? "hydrating" : "idle",
        },
        customShelves: {
          ...INITIAL_DOMAIN_HYDRATION,
          status: authLoading ? "hydrating" : "idle",
        },
      });
      setSyncReady(!authLoading);
      return;
    }

    if (uidChanged) {
      libraryMapRef.current = {};
      legacyFavMapRef.current = {};
      goalPrefsRef.current = {
        goalType: "pages",
        dailyTarget: 25,
        weeklyTargetDays: 5,
      };
      completedDatesRef.current = [];
      setLibraryMap({});
      setLegacyFavMap({});
      setGoalPrefs({
        goalType: "pages",
        dailyTarget: 25,
        weeklyTargetDays: 5,
      });
      setCompletedDates([]);
    }

    setSyncReady(false);
    setHydration((prev) => ({
      library: uidChanged
        ? {
            ...INITIAL_DOMAIN_HYDRATION,
            status: "hydrating",
          }
        : {
            ...prev.library,
            status: prev.library.hasHydratedOnce ? "stale" : "hydrating",
            syncError: null,
            isQuotaOrPermissionError: false,
          },
      favourites: uidChanged
        ? {
            ...INITIAL_DOMAIN_HYDRATION,
            status: "hydrating",
          }
        : {
            ...prev.favourites,
            status: prev.favourites.hasHydratedOnce ? "stale" : "hydrating",
            syncError: null,
            isQuotaOrPermissionError: false,
          },
      schedule: uidChanged
        ? {
            ...INITIAL_DOMAIN_HYDRATION,
            status: "hydrating",
          }
        : {
            ...prev.schedule,
            status: prev.schedule.hasHydratedOnce ? "stale" : "hydrating",
            syncError: null,
            isQuotaOrPermissionError: false,
          },
      customShelves: uidChanged
        ? {
            ...INITIAL_DOMAIN_HYDRATION,
            status: "hydrating",
          }
        : prev.customShelves,
    }));

    let profileLoaded = false;
    let libraryLoaded = false;
    let readingLogLoaded = false;

    const markReadyIfAllLoaded = () => {
      if (listenerGenRef.current !== gen) return;
      if (profileLoaded && libraryLoaded && readingLogLoaded) {
        setSyncReady(true);
      }
    };

    const unsubscribes: Unsubscribe[] = [];

    // 1. User profile & reading preferences: users/{uid}
    const userDocRef = doc(firestore, "users", uid);
    unsubscribes.push(
      onSnapshot(
        userDocRef,
        (snap) => {
          if (listenerGenRef.current !== gen) return;
          if (snap.exists()) {
            const raw = snap.data();
            const goalType: ReadingGoalType =
              raw.goalType === "minutes" ? "minutes" : "pages";
            const dailyTarget =
              typeof raw.dailyTarget === "number" && raw.dailyTarget > 0
                ? Math.round(raw.dailyTarget)
                : typeof raw.dailyPageGoal === "number" &&
                  raw.dailyPageGoal > 0
                ? Math.round(raw.dailyPageGoal)
                : 25;
            const weeklyTargetDays =
              typeof raw.weeklyTargetDays === "number" &&
              raw.weeklyTargetDays >= 1 &&
              raw.weeklyTargetDays <= 7
                ? Math.round(raw.weeklyTargetDays)
                : 5;

            setGoalPrefs({ goalType, dailyTarget, weeklyTargetDays });
          } else {
            // Seed default preferences on first visit without overwriting anything
            setDoc(
              userDocRef,
              {
                displayName: currentUser?.displayName || "",
                email: currentUser?.email || "",
                photoURL: currentUser?.photoURL || null,
                dailyPageGoal: 25,
                dailyTarget: 25,
                goalType: "pages",
                weeklyTargetDays: 5,
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            ).catch((err) => {
              console.warn("Could not initialize user profile doc:", err);
            });
          }
          profileLoaded = true;
          updateDomainHydration(
            "schedule",
            {
              status: "synced",
              hasHydratedOnce: true,
              lastSyncedAt: new Date().toISOString(),
              syncError: null,
              isQuotaOrPermissionError: false,
            },
            gen
          );
          markReadyIfAllLoaded();
        },
        (error) => {
          if (listenerGenRef.current !== gen) return;
          console.error("Firestore profile listener error:", error);
          profileLoaded = true;
          updateDomainHydration(
            "schedule",
            {
              status: "error",
              syncError: error?.message || "Could not sync reading schedule",
              isQuotaOrPermissionError: isQuotaOrPermissionFirestoreError(error),
            },
            gen
          );
          markReadyIfAllLoaded();
        }
      )
    );

    // 2. Unified library: users/{uid}/library/{bookId}
    const libraryColRef = collection(firestore, "users", uid, "library");
    unsubscribes.push(
      onSnapshot(
        libraryColRef,
        (snapshot) => {
          if (listenerGenRef.current !== gen) return;
          const nextMap: Record<string, LibraryRecord> = {};
          snapshot.forEach((docSnap) => {
            const parsed = parseLibraryDoc(docSnap.id, docSnap.data());
            nextMap[parsed.book.id] = parsed;
          });
          setLibraryMap(nextMap);
          libraryLoaded = true;
          const nowIso = new Date().toISOString();
          updateDomainHydration(
            "library",
            {
              status: "synced",
              hasHydratedOnce: true,
              lastSyncedAt: nowIso,
              syncError: null,
              isQuotaOrPermissionError: false,
            },
            gen
          );
          updateDomainHydration(
            "favourites",
            {
              status: "synced",
              hasHydratedOnce: true,
              lastSyncedAt: nowIso,
              syncError: null,
              isQuotaOrPermissionError: false,
            },
            gen
          );
          markReadyIfAllLoaded();
        },
        (error) => {
          if (listenerGenRef.current !== gen) return;
          console.error("Firestore library listener error:", error);
          libraryLoaded = true;
          const isRestricted = isQuotaOrPermissionFirestoreError(error);
          const message = error?.message || "Could not sync library";
          updateDomainHydration(
            "library",
            {
              status: "error",
              syncError: message,
              isQuotaOrPermissionError: isRestricted,
            },
            gen
          );
          updateDomainHydration(
            "favourites",
            {
              status: "error",
              syncError: message,
              isQuotaOrPermissionError: isRestricted,
            },
            gen
          );
          markReadyIfAllLoaded();
        }
      )
    );

    // 3. Reading log & streaks: users/{uid}/readingLog/{yyyy-mm-dd}
    const readingLogColRef = collection(firestore, "users", uid, "readingLog");
    unsubscribes.push(
      onSnapshot(
        readingLogColRef,
        (snapshot) => {
          if (listenerGenRef.current !== gen) return;
          const dates: string[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data();
            const key =
              typeof raw.dateKey === "string" ? raw.dateKey : docSnap.id;
            if (/^\d{4}-\d{2}-\d{2}$/.test(key) && raw.completed !== false) {
              dates.push(key);
            }
          });
          setCompletedDates(Array.from(new Set(dates)).sort());
          readingLogLoaded = true;
          updateDomainHydration(
            "schedule",
            {
              status: "synced",
              hasHydratedOnce: true,
              lastSyncedAt: new Date().toISOString(),
              syncError: null,
              isQuotaOrPermissionError: false,
            },
            gen
          );
          markReadyIfAllLoaded();
        },
        (error) => {
          if (listenerGenRef.current !== gen) return;
          console.error("Firestore readingLog listener error:", error);
          readingLogLoaded = true;
          updateDomainHydration(
            "schedule",
            {
              status: "error",
              syncError: error?.message || "Could not sync reading log",
              isQuotaOrPermissionError: isQuotaOrPermissionFirestoreError(error),
            },
            gen
          );
          markReadyIfAllLoaded();
        }
      )
    );

    // 4. Legacy favourites compatibility: users/{uid}/favourites
    const legacyFavsColRef = collection(firestore, "users", uid, "favourites");
    unsubscribes.push(
      onSnapshot(
        legacyFavsColRef,
        (snapshot) => {
          if (listenerGenRef.current !== gen) return;
          const nextLegacy: Record<string, BookSnapshot> = {};
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as RawGoogleVolume;
            const normalized = normalizeGoogleBook(raw);
            if (normalized) {
              const snap = toBookSnapshot(normalized);
              nextLegacy[snap.id] = snap;
            }
          });
          setLegacyFavMap(nextLegacy);
        },
        (error) => {
          if (listenerGenRef.current !== gen) return;
          console.warn("Legacy favourites listener skipped:", error);
        }
      )
    );

    return () => {
      unsubscribes.forEach((unsub) => unsub());
    };
  }, [
    uid,
    authLoading,
    syncRevision,
    updateDomainHydration,
    currentUser?.displayName,
    currentUser?.email,
    currentUser?.photoURL,
  ]);

  // Derived ReaderStoreData (shelves, favourites, schedule, notes)
  const data = useMemo<ReaderStoreData>(() => {
    const shelves: Record<string, ShelfBookEntry> = {};
    const favourites: Record<string, BookSnapshot> = { ...legacyFavMap };
    const allNotes: BookNote[] = [];

    for (const record of Object.values(libraryMap)) {
      if (record.shelf) {
        shelves[record.book.id] = {
          book: record.book,
          shelf: record.shelf,
          progress: record.progress,
          addedAt: record.addedAt,
          updatedAt: record.updatedAt,
          startedAt: record.startedAt,
          finishedAt: record.finishedAt,
        };
      }
      if (record.isFavourite) {
        favourites[record.book.id] = record.book;
      }
      if (record.notes.length > 0) {
        allNotes.push(...record.notes);
      }
    }

    allNotes.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return {
      version: 2,
      shelves,
      favourites,
      schedule: {
        goalType: goalPrefs.goalType,
        dailyTarget: goalPrefs.dailyTarget,
        weeklyTargetDays: goalPrefs.weeklyTargetDays,
        completedDates,
      },
      notes: allNotes,
    };
  }, [libraryMap, legacyFavMap, goalPrefs, completedDates]);

  const promptSignIn = useCallback(() => {
    const now = Date.now();
    if (now - lastPromptAtRef.current < 1400) return;
    lastPromptAtRef.current = now;

    const currentPath =
      typeof router.asPath === "string" &&
      router.asPath.startsWith("/") &&
      !router.asPath.startsWith("/account")
        ? router.asPath
        : null;

    const loginHref = currentPath
      ? `/account/login?next=${encodeURIComponent(currentPath)}`
      : "/account/login";

    toast({
      title: "Sign in to sync your library",
      description:
        "Sign in to save your shelves and sync your reading rhythm across devices.",
      status: "info",
      icon: "owl",
      duration: 5000,
      action: {
        label: "Sign In",
        href: loginHref,
      },
    });
  }, [router.asPath, toast]);

  const ensureSignedIn = useCallback((): string | null => {
    if (!uid) {
      promptSignIn();
      return null;
    }
    if (!firestore) {
      toast({
        title: "Cloud sync unavailable",
        description: "Firebase Firestore is not configured in this environment.",
        status: "error",
        duration: 4000,
      });
      return null;
    }
    return uid;
  }, [uid, promptSignIn, toast]);

  const handleSyncError = useCallback(
    (actionLabel: string, error: unknown) => {
      console.error(`Firestore sync error (${actionLabel}):`, error);
      toast({
        title: `Could not ${actionLabel}`,
        description: "Please check your connection and try again.",
        status: "error",
        duration: 4000,
      });
    },
    [toast]
  );

  // --- Shelves ---

  const addToShelf = useCallback(
    (bookInput: Book | BookSnapshot, shelf: ShelfType): boolean => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return false;

      const snapshot = normalizeToSnapshot(bookInput);
      const now = new Date().toISOString();
      const existing = libraryMapRef.current[snapshot.id];

      const totalPages =
        existing?.progress.totalPages ?? snapshot.pageCount ?? null;
      const currentPage =
        shelf === "finished" && totalPages
          ? totalPages
          : existing?.progress.currentPage ?? 0;

      const nextRecord: LibraryRecord = {
        book: snapshot,
        shelf,
        isFavourite:
          existing?.isFavourite ?? Boolean(legacyFavMapRef.current[snapshot.id]),
        progress: { currentPage, totalPages },
        addedAt: existing?.addedAt ?? now,
        updatedAt: now,
        startedAt:
          shelf === "reading"
            ? existing?.startedAt ?? now
            : existing?.startedAt ?? null,
        finishedAt: shelf === "finished" ? existing?.finishedAt ?? now : null,
        notes: existing?.notes ?? [],
      };

      setLibraryMap((prev) => ({
        ...prev,
        [snapshot.id]: nextRecord,
      }));

      const docRef = doc(firestore, "users", activeUid, "library", snapshot.id);
      setDoc(
        docRef,
        {
          ...serializeBookSnapshotFields(snapshot),
          shelf: nextRecord.shelf,
          isFavourite: nextRecord.isFavourite,
          currentPage: nextRecord.progress.currentPage,
          totalPages: nextRecord.progress.totalPages,
          addedAt: nextRecord.addedAt,
          startedAt: nextRecord.startedAt,
          finishedAt: nextRecord.finishedAt,
          notes: serializeNotesForFirestore(nextRecord.notes),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch((error) => handleSyncError("save book to shelf", error));

      trackShelfChange(shelf, snapshot.categories);
      return true;
    },
    [ensureSignedIn, handleSyncError]
  );

  const moveToShelf = useCallback(
    (bookId: string, shelf: ShelfType): boolean => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return false;

      const existing = libraryMapRef.current[bookId];
      if (!existing) return false;

      const now = new Date().toISOString();
      const totalPages = existing.progress.totalPages;
      const currentPage =
        shelf === "finished" && totalPages
          ? totalPages
          : existing.progress.currentPage;

      const nextRecord: LibraryRecord = {
        ...existing,
        shelf,
        progress: { currentPage, totalPages },
        updatedAt: now,
        startedAt:
          shelf === "reading" ? existing.startedAt ?? now : existing.startedAt,
        finishedAt: shelf === "finished" ? now : null,
      };

      setLibraryMap((prev) => ({
        ...prev,
        [bookId]: nextRecord,
      }));

      const docRef = doc(firestore, "users", activeUid, "library", bookId);
      updateDoc(docRef, {
        shelf: nextRecord.shelf,
        currentPage: nextRecord.progress.currentPage,
        startedAt: nextRecord.startedAt,
        finishedAt: nextRecord.finishedAt,
        updatedAt: serverTimestamp(),
      }).catch((error) => handleSyncError("move book between shelves", error));

      trackShelfChange(shelf, existing.book.categories);
      return true;
    },
    [ensureSignedIn, handleSyncError]
  );

  const removeFromShelf = useCallback(
    (bookId: string): boolean => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return false;

      const existing = libraryMapRef.current[bookId];
      if (!existing || !existing.shelf) return false;

      const shouldDeleteDoc =
        !existing.isFavourite && existing.notes.length === 0;

      setLibraryMap((prev) => {
        const next = { ...prev };
        if (shouldDeleteDoc) {
          delete next[bookId];
        } else if (next[bookId]) {
          next[bookId] = {
            ...next[bookId],
            shelf: null,
            updatedAt: new Date().toISOString(),
          };
        }
        return next;
      });

      const docRef = doc(firestore, "users", activeUid, "library", bookId);
      if (shouldDeleteDoc) {
        deleteDoc(docRef).catch((error) =>
          handleSyncError("remove book from shelf", error)
        );
      } else {
        updateDoc(docRef, {
          shelf: null,
          updatedAt: serverTimestamp(),
        }).catch((error) => handleSyncError("remove book from shelf", error));
      }

      return true;
    },
    [ensureSignedIn, handleSyncError]
  );

  const getShelfEntry = useCallback(
    (bookId: string): ShelfBookEntry | null => data.shelves[bookId] ?? null,
    [data.shelves]
  );

  const getShelfForBook = useCallback(
    (bookId: string): ShelfType | null => data.shelves[bookId]?.shelf ?? null,
    [data.shelves]
  );

  const getBooksByShelf = useCallback(
    (shelf: ShelfType): ShelfBookEntry[] =>
      Object.values(data.shelves)
        .filter((entry) => entry.shelf === shelf)
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        ),
    [data.shelves]
  );

  // --- Favourites ---

  const toggleFavourite = useCallback(
    (bookInput: Book | BookSnapshot): boolean | null => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return null;

      const snapshot = normalizeToSnapshot(bookInput);
      const existing = libraryMapRef.current[snapshot.id];
      const currentlyFav =
        Boolean(existing?.isFavourite) ||
        Boolean(legacyFavMapRef.current[snapshot.id]);
      const nextFav = !currentlyFav;
      const now = new Date().toISOString();

      const docRef = doc(firestore, "users", activeUid, "library", snapshot.id);

      if (nextFav) {
        const nextRecord: LibraryRecord = existing
          ? {
              ...existing,
              book: snapshot,
              isFavourite: true,
              updatedAt: now,
            }
          : {
              book: snapshot,
              shelf: null,
              isFavourite: true,
              progress: { currentPage: 0, totalPages: snapshot.pageCount ?? null },
              addedAt: now,
              updatedAt: now,
              startedAt: null,
              finishedAt: null,
              notes: [],
            };

        setLibraryMap((prev) => ({
          ...prev,
          [snapshot.id]: nextRecord,
        }));

        setDoc(
          docRef,
          {
            ...serializeBookSnapshotFields(snapshot),
            shelf: nextRecord.shelf,
            isFavourite: true,
            currentPage: nextRecord.progress.currentPage,
            totalPages: nextRecord.progress.totalPages,
            addedAt: nextRecord.addedAt,
            startedAt: nextRecord.startedAt,
            finishedAt: nextRecord.finishedAt,
            notes: serializeNotesForFirestore(nextRecord.notes),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch((error) => handleSyncError("save favourite", error));
      } else {
        const shouldDeleteLibraryDoc =
          !existing || (!existing.shelf && existing.notes.length === 0);

        setLibraryMap((prev) => {
          const next = { ...prev };
          if (shouldDeleteLibraryDoc) {
            delete next[snapshot.id];
          } else if (next[snapshot.id]) {
            next[snapshot.id] = {
              ...next[snapshot.id],
              isFavourite: false,
              updatedAt: now,
            };
          }
          return next;
        });

        setLegacyFavMap((prev) => {
          if (!prev[snapshot.id]) return prev;
          const next = { ...prev };
          delete next[snapshot.id];
          return next;
        });

        if (existing) {
          if (shouldDeleteLibraryDoc) {
            deleteDoc(docRef).catch((error) =>
              handleSyncError("remove favourite", error)
            );
          } else {
            updateDoc(docRef, {
              isFavourite: false,
              updatedAt: serverTimestamp(),
            }).catch((error) => handleSyncError("remove favourite", error));
          }
        }

        // Clean up any legacy document in users/{uid}/favourites for backwards compatibility
        const legacyCol = collection(firestore, "users", activeUid, "favourites");
        deleteDoc(doc(legacyCol, snapshot.id)).catch(() => {});
        getDocs(query(legacyCol, where("id", "==", snapshot.id)))
          .then((snap) =>
            Promise.all(snap.docs.map((d) => deleteDoc(d.ref)))
          )
          .catch(() => {});
      }

      return nextFav;
    },
    [ensureSignedIn, handleSyncError]
  );

  const isFavourite = useCallback(
    (bookId: string): boolean => Boolean(data.favourites[bookId]),
    [data.favourites]
  );

  const getFavourites = useCallback(
    (): BookSnapshot[] => Object.values(data.favourites),
    [data.favourites]
  );

  const favouriteCount = useMemo(
    () => Object.keys(data.favourites).length,
    [data.favourites]
  );

  const shelfCounts = useMemo(() => {
    const counts = {
      reading: 0,
      "want-to-read": 0,
      finished: 0,
      total: 0,
    };
    for (const entry of Object.values(data.shelves)) {
      counts[entry.shelf] += 1;
      counts.total += 1;
    }
    return counts;
  }, [data.shelves]);

  const totalPagesLogged = useMemo(() => {
    let total = 0;
    for (const entry of Object.values(data.shelves)) {
      if (entry.shelf === "finished" && entry.progress.totalPages) {
        total += entry.progress.totalPages;
      } else {
        total += entry.progress.currentPage || 0;
      }
    }
    return total;
  }, [data.shelves]);

  const dailyPagesPace = useMemo(
    () => getDailyPagesPace(data.schedule),
    [data.schedule]
  );

  // --- Reading Progress ---

  const updateProgress = useCallback(
    (
      bookId: string,
      currentPage: number,
      totalPages?: number | null,
      bookInput?: Book | BookSnapshot
    ): boolean => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return false;

      const existing = libraryMapRef.current[bookId];
      if (!existing && !bookInput) return false;

      const snapshot = bookInput
        ? normalizeToSnapshot(bookInput)
        : existing!.book;
      const now = new Date().toISOString();

      const nextTotal =
        totalPages !== undefined
          ? totalPages && totalPages > 0
            ? Math.floor(totalPages)
            : null
          : existing?.progress.totalPages ?? snapshot.pageCount ?? null;

      const clampedPage = Math.max(
        0,
        nextTotal
          ? Math.min(Math.floor(currentPage), nextTotal)
          : Math.floor(currentPage)
      );

      const isCompleted = Boolean(nextTotal && clampedPage >= nextTotal);
      const baseShelf = existing?.shelf ?? "reading";
      const nextShelf: ShelfType = isCompleted
        ? "finished"
        : clampedPage > 0 && baseShelf === "want-to-read"
        ? "reading"
        : baseShelf;

      const nextRecord: LibraryRecord = {
        book: snapshot,
        shelf: nextShelf,
        isFavourite:
          existing?.isFavourite ?? Boolean(legacyFavMapRef.current[bookId]),
        progress: {
          currentPage: clampedPage,
          totalPages: nextTotal,
        },
        addedAt: existing?.addedAt ?? now,
        updatedAt: now,
        startedAt:
          clampedPage > 0
            ? existing?.startedAt ?? now
            : existing?.startedAt ?? null,
        finishedAt: isCompleted ? existing?.finishedAt ?? now : null,
        notes: existing?.notes ?? [],
      };

      const previousRecord = libraryMapRef.current[bookId];
      const deltaPages = Math.max(
        0,
        clampedPage - (previousRecord?.progress.currentPage ?? 0)
      );
      trackProgressLog(deltaPages, snapshot.categories);
      setLibraryMap((prev) => ({
        ...prev,
        [bookId]: nextRecord,
      }));

      const docRef = doc(firestore, "users", activeUid, "library", bookId);
      setDoc(
        docRef,
        {
          ...serializeBookSnapshotFields(snapshot),
          shelf: nextRecord.shelf,
          isFavourite: nextRecord.isFavourite,
          currentPage: nextRecord.progress.currentPage,
          totalPages: nextRecord.progress.totalPages,
          addedAt: nextRecord.addedAt,
          startedAt: nextRecord.startedAt,
          finishedAt: nextRecord.finishedAt,
          notes: serializeNotesForFirestore(nextRecord.notes),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch((error) => {
        // Roll back optimistic progress update only if the same user is still active
        if (activeUidRef.current === activeUid) {
          setLibraryMap((prev) => {
            if (previousRecord) {
              return { ...prev, [bookId]: previousRecord };
            }
            const copy = { ...prev };
            delete copy[bookId];
            return copy;
          });
        }
        handleSyncError("update reading progress", error);
      });

      return true;
    },
    [ensureSignedIn, handleSyncError]
  );

  const getBookProgress = useCallback(
    (bookId: string): CalculatedBookProgress | null => {
      const entry = data.shelves[bookId];
      if (!entry) return null;
      return calculateBookProgress(
        entry.progress.currentPage,
        entry.progress.totalPages,
        dailyPagesPace
      );
    },
    [data.shelves, dailyPagesPace]
  );

  // --- Reading Schedule & Daily Log ---

  const setDailyGoal = useCallback(
    (
      goalType: ReadingGoalType,
      dailyTarget: number,
      weeklyTargetDays?: number
    ): boolean => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return false;

      const safeTarget = Math.max(1, Math.min(1000, Math.round(dailyTarget)));
      const safeWeekly =
        typeof weeklyTargetDays === "number"
          ? Math.max(1, Math.min(7, Math.round(weeklyTargetDays)))
          : goalPrefsRef.current.weeklyTargetDays;

      const dailyPageGoal =
        goalType === "pages"
          ? safeTarget
          : Math.max(1, Math.round(safeTarget / MINUTES_PER_PAGE));

      setGoalPrefs({
        goalType,
        dailyTarget: safeTarget,
        weeklyTargetDays: safeWeekly,
      });

      const userRef = doc(firestore, "users", activeUid);
      setDoc(
        userRef,
        {
          displayName: currentUser?.displayName || "",
          email: currentUser?.email || "",
          photoURL: currentUser?.photoURL || null,
          goalType,
          dailyTarget: safeTarget,
          dailyPageGoal,
          weeklyTargetDays: safeWeekly,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch((error) => handleSyncError("save reading goal", error));

      return true;
    },
    [
      ensureSignedIn,
      handleSyncError,
      currentUser?.displayName,
      currentUser?.email,
      currentUser?.photoURL,
    ]
  );

  const toggleReadingDay = useCallback(
    (dateKey?: string): boolean => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return false;

      const key = dateKey || formatLocalDateKey();
      const exists = completedDatesRef.current.includes(key);

      setCompletedDates((prev) =>
        exists ? prev.filter((d) => d !== key) : [...prev, key].sort()
      );

      const logDocRef = doc(firestore, "users", activeUid, "readingLog", key);
      if (exists) {
        deleteDoc(logDocRef).catch((error) =>
          handleSyncError("update reading schedule", error)
        );
      } else {
        const prefs = goalPrefsRef.current;
        const pagesLogged =
          prefs.goalType === "pages"
            ? prefs.dailyTarget
            : Math.max(1, Math.round(prefs.dailyTarget / MINUTES_PER_PAGE));
        const minutesLogged =
          prefs.goalType === "minutes"
            ? prefs.dailyTarget
            : Math.max(1, Math.round(prefs.dailyTarget * MINUTES_PER_PAGE));

        setDoc(
          logDocRef,
          {
            dateKey: key,
            completed: true,
            pagesLogged,
            minutesLogged,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch((error) => handleSyncError("log reading day", error));
      }

      return true;
    },
    [ensureSignedIn, handleSyncError]
  );

  const markTodayRead = useCallback(
    (pagesDelta?: number): boolean => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return false;

      const todayKey = formatLocalDateKey();
      const alreadyDone = completedDatesRef.current.includes(todayKey);

      if (!alreadyDone) {
        setCompletedDates((prev) => [...prev, todayKey].sort());
      }

      const prefs = goalPrefsRef.current;
      const defaultPages =
        prefs.goalType === "pages"
          ? prefs.dailyTarget
          : Math.max(1, Math.round(prefs.dailyTarget / MINUTES_PER_PAGE));
      const pagesLogged =
        typeof pagesDelta === "number" && pagesDelta > 0
          ? Math.round(pagesDelta)
          : defaultPages;
      const minutesLogged = Math.max(
        1,
        Math.round(pagesLogged * MINUTES_PER_PAGE)
      );

      const logDocRef = doc(
        firestore,
        "users",
        activeUid,
        "readingLog",
        todayKey
      );
      setDoc(
        logDocRef,
        {
          dateKey: todayKey,
          completed: true,
          pagesLogged,
          minutesLogged,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch((error) => handleSyncError("log today's reading", error));

      trackProgressLog(pagesLogged);
      return true;
    },
    [ensureSignedIn, handleSyncError]
  );

  const isDayCompleted = useCallback(
    (dateKey?: string): boolean => {
      const key = dateKey || formatLocalDateKey();
      return completedDates.includes(key);
    },
    [completedDates]
  );

  const currentWeek = useMemo(
    () =>
      mounted
        ? getCurrentWeekSchedule(completedDates)
        : SSR_PLACEHOLDER_WEEK,
    [mounted, completedDates]
  );

  const streaks = useMemo(
    () =>
      mounted
        ? calculateReadingStreaks(completedDates)
        : SSR_PLACEHOLDER_STREAKS,
    [mounted, completedDates]
  );

  // --- Book Notes & Quotes (stored inside users/{uid}/library/{bookId}.notes) ---

  const addBookNote = useCallback(
    (
      bookId: string,
      content: string,
      options?: {
        type?: BookNoteType;
        pageNumber?: number | null;
        book?: Book | BookSnapshot;
      }
    ): BookNote | null => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return null;

      const trimmed = content.trim().slice(0, 2000);
      if (!bookId || !trimmed) return null;

      const existing = libraryMapRef.current[bookId];
      if ((existing?.notes?.length ?? 0) >= 100) {
        toast({
          title: "Notebook limit reached",
          description: "You can save up to 100 notes per book.",
          status: "warning",
          duration: 3500,
        });
        return null;
      }

      const now = new Date().toISOString();
      const note: BookNote = {
        id: generateNoteId(),
        bookId,
        type: options?.type === "quote" ? "quote" : "note",
        content: trimmed,
        pageNumber:
          typeof options?.pageNumber === "number" && options.pageNumber > 0
            ? Math.floor(options.pageNumber)
            : null,
        createdAt: now,
        updatedAt: now,
      };
      const snapshot: BookSnapshot = options?.book
        ? normalizeToSnapshot(options.book)
        : existing?.book ?? {
            id: bookId,
            title: "Untitled",
            subtitle: null,
            authors: [],
            coverUrl: null,
            openLibraryCoverUrl: null,
            pageCount: null,
            estimatedReadingMinutes: null,
            categories: [],
            averageRating: null,
            publishedDate: null,
            previewLink: null,
            webReaderLink: null,
          };

      const nextNotes = [note, ...(existing?.notes ?? [])];
      const nextRecord: LibraryRecord = existing
        ? {
            ...existing,
            book: snapshot,
            notes: nextNotes,
            updatedAt: now,
          }
        : {
            book: snapshot,
            shelf: null,
            isFavourite: Boolean(legacyFavMapRef.current[bookId]),
            progress: { currentPage: 0, totalPages: snapshot.pageCount ?? null },
            addedAt: now,
            updatedAt: now,
            startedAt: null,
            finishedAt: null,
            notes: nextNotes,
          };

      setLibraryMap((prev) => ({
        ...prev,
        [bookId]: nextRecord,
      }));

      const docRef = doc(firestore, "users", activeUid, "library", bookId);
      setDoc(
        docRef,
        {
          ...serializeBookSnapshotFields(snapshot),
          shelf: nextRecord.shelf,
          isFavourite: nextRecord.isFavourite,
          currentPage: nextRecord.progress.currentPage,
          totalPages: nextRecord.progress.totalPages,
          addedAt: nextRecord.addedAt,
          startedAt: nextRecord.startedAt,
          finishedAt: nextRecord.finishedAt,
          notes: serializeNotesForFirestore(nextNotes),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch((error) => handleSyncError("save note", error));

      return note;
    },
    [ensureSignedIn, handleSyncError]
  );

  const updateBookNote = useCallback(
    (
      noteId: string,
      updates: Partial<Pick<BookNote, "content" | "type" | "pageNumber">>
    ): boolean => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return false;

      const ownerEntry = Object.values(libraryMapRef.current).find((record) =>
        record.notes.some((n) => n.id === noteId)
      );
      if (!ownerEntry) return false;

      const now = new Date().toISOString();
      const nextNotes = ownerEntry.notes.map((note) =>
        note.id === noteId
          ? {
              ...note,
              ...updates,
              content:
                updates.content !== undefined
                  ? updates.content.trim().slice(0, 2000)
                  : note.content,
              updatedAt: now,
            }
          : note
      );

      setLibraryMap((prev) => ({
        ...prev,
        [ownerEntry.book.id]: {
          ...ownerEntry,
          notes: nextNotes,
          updatedAt: now,
        },
      }));

      const docRef = doc(
        firestore,
        "users",
        activeUid,
        "library",
        ownerEntry.book.id
      );
      updateDoc(docRef, {
        notes: serializeNotesForFirestore(nextNotes),
        updatedAt: serverTimestamp(),
      }).catch((error) => handleSyncError("update note", error));

      return true;
    },
    [ensureSignedIn, handleSyncError]
  );

  const deleteBookNote = useCallback(
    (noteId: string): boolean => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return false;

      const ownerEntry = Object.values(libraryMapRef.current).find((record) =>
        record.notes.some((n) => n.id === noteId)
      );
      if (!ownerEntry) return false;

      const nextNotes = ownerEntry.notes.filter((note) => note.id !== noteId);
      const shouldDeleteDoc =
        !ownerEntry.shelf && !ownerEntry.isFavourite && nextNotes.length === 0;

      setLibraryMap((prev) => {
        const next = { ...prev };
        if (shouldDeleteDoc) {
          delete next[ownerEntry.book.id];
        } else if (next[ownerEntry.book.id]) {
          next[ownerEntry.book.id] = {
            ...next[ownerEntry.book.id],
            notes: nextNotes,
            updatedAt: new Date().toISOString(),
          };
        }
        return next;
      });

      const docRef = doc(
        firestore,
        "users",
        activeUid,
        "library",
        ownerEntry.book.id
      );
      if (shouldDeleteDoc) {
        deleteDoc(docRef).catch((error) =>
          handleSyncError("delete note", error)
        );
      } else {
        updateDoc(docRef, {
          notes: serializeNotesForFirestore(nextNotes),
          updatedAt: serverTimestamp(),
        }).catch((error) => handleSyncError("delete note", error));
      }

      return true;
    },
    [ensureSignedIn, handleSyncError]
  );

  const getNotesForBook = useCallback(
    (bookId: string): BookNote[] =>
      libraryMap[bookId]?.notes ?? [],
    [libraryMap]
  );

  const [customShelves, setCustomShelves] = useState<CustomCloudShelf[]>([]);
  const [customShelfBooks, setCustomShelfBooks] = useState<
    Record<string, string[]>
  >({});
  const customShelfMembership = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const [shelfId, bookIds] of Object.entries(customShelfBooks)) {
      for (const bId of bookIds) {
        if (!map[bId]) map[bId] = [];
        map[bId].push(shelfId);
      }
    }
    return map;
  }, [customShelfBooks]);

  // Real-time listener for custom Cloud Bookshelves and membership
  useEffect(() => {
    const gen = ++customShelvesGenRef.current;
    const uidChanged = prevCustomShelvesUidRef.current !== uid;
    prevCustomShelvesUidRef.current = uid;

    if (!uid || !firestore) {
      setCustomShelves([]);
      setCustomShelfBooks({});
      updateDomainHydration(
        "customShelves",
        {
          ...INITIAL_DOMAIN_HYDRATION,
          status: authLoading ? "hydrating" : "idle",
        },
        gen,
        customShelvesGenRef
      );
      return;
    }

    if (uidChanged) {
      setCustomShelves([]);
      setCustomShelfBooks({});
    }

    setHydration((prev) => ({
      ...prev,
      customShelves: uidChanged
        ? {
            ...INITIAL_DOMAIN_HYDRATION,
            status: "hydrating",
          }
        : {
            ...prev.customShelves,
            status: prev.customShelves.hasHydratedOnce ? "stale" : "hydrating",
            syncError: null,
            isQuotaOrPermissionError: false,
          },
    }));

    const dbRef = firestore;
    const shelfBookUnsubs = new Map<string, Unsubscribe>();
    const shelvesRef = collection(dbRef, "users", uid, "bookshelves");

    const unsubShelves = onSnapshot(
      shelvesRef,
      (snap) => {
        if (customShelvesGenRef.current !== gen) return;
        const list: CustomCloudShelf[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: typeof d.name === "string" ? d.name : "Untitled Shelf",
            description:
              typeof d.description === "string" ? d.description : undefined,
            desc: typeof d.desc === "string" ? d.desc : undefined,
            bookCount:
              typeof d.bookCount === "number" && Number.isFinite(d.bookCount)
                ? Math.max(0, d.bookCount)
                : 0,
            createdAt: d.createdAt,
          };
        });
        setCustomShelves(list);
        updateDomainHydration(
          "customShelves",
          {
            status: "synced",
            hasHydratedOnce: true,
            lastSyncedAt: new Date().toISOString(),
            syncError: null,
            isQuotaOrPermissionError: false,
          },
          gen,
          customShelvesGenRef
        );

        const activeIds = new Set(list.map((s) => s.id));
        for (const [existingId, unsub] of shelfBookUnsubs.entries()) {
          if (!activeIds.has(existingId)) {
            unsub();
            shelfBookUnsubs.delete(existingId);
            setCustomShelfBooks((prev) => {
              const copy = { ...prev };
              delete copy[existingId];
              return copy;
            });
          }
        }

        for (const shelf of list) {
          if (shelfBookUnsubs.has(shelf.id)) continue;
          const booksRef = collection(
            dbRef,
            "users",
            uid,
            "bookshelves",
            shelf.id,
            "books"
          );
          const unsubBooks = onSnapshot(
            booksRef,
            (booksSnap) => {
              if (customShelvesGenRef.current !== gen) return;
              const ids = booksSnap.docs.map((b) => b.id);
              setCustomShelfBooks((prev) => ({
                ...prev,
                [shelf.id]: ids,
              }));
            },
            (err) => {
              if (customShelvesGenRef.current !== gen) return;
              console.warn("Could not listen to shelf books:", err);
            }
          );
          shelfBookUnsubs.set(shelf.id, unsubBooks);
        }
      },
      (err) => {
        if (customShelvesGenRef.current !== gen) return;
        console.warn("Could not listen to custom bookshelves:", err);
        updateDomainHydration(
          "customShelves",
          {
            status: "error",
            syncError: err?.message || "Could not sync custom bookshelves",
            isQuotaOrPermissionError: isQuotaOrPermissionFirestoreError(err),
          },
          gen,
          customShelvesGenRef
        );
      }
    );

    return () => {
      unsubShelves();
      shelfBookUnsubs.forEach((u) => u());
      shelfBookUnsubs.clear();
    };
  }, [uid, authLoading, syncRevision, updateDomainHydration]);

  const getCustomShelfIdsForBook = useCallback(
    (bookId: string): string[] => customShelfMembership[bookId] ?? [],
    [customShelfMembership]
  );

  const createCustomShelf = useCallback(
    async (name: string, description = ""): Promise<string | null> => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore) return null;
      const cleanName = name.trim().slice(0, 120);
      if (!cleanName) return null;
      const cleanDesc = description.trim().slice(0, 500);

      try {
        const ref = await addDoc(
          collection(firestore, "users", activeUid, "bookshelves"),
          {
            coverImage: "",
            name: cleanName,
            description: cleanDesc,
            desc: cleanDesc,
            createdAt: serverTimestamp(),
            bookCount: 0,
            previewImages: [],
          }
        );
        return ref.id;
      } catch (error) {
        handleSyncError("create custom bookshelf", error);
        return null;
      }
    },
    [ensureSignedIn, handleSyncError]
  );

  const setBookInCustomShelf = useCallback(
    async (
      shelfId: string,
      bookInput: Book | BookSnapshot,
      include: boolean
    ): Promise<boolean> => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore || !shelfId || !bookInput?.id) return false;

      const snapshot = normalizeToSnapshot(bookInput);
      const currentIds = customShelfBooks[shelfId] ?? [];
      const alreadyIn = currentIds.includes(snapshot.id);
      if (include === alreadyIn) return true; // idempotent

      const prevShelfIds = currentIds;
      const prevShelves = customShelves;

      // Optimistic state update
      setCustomShelfBooks((prev) => ({
        ...prev,
        [shelfId]: include
          ? [...(prev[shelfId] ?? []), snapshot.id]
          : (prev[shelfId] ?? []).filter((id) => id !== snapshot.id),
      }));
      setCustomShelves((prev) =>
        prev.map((s) =>
          s.id === shelfId
            ? { ...s, bookCount: Math.max(0, s.bookCount + (include ? 1 : -1)) }
            : s
        )
      );

      const shelfDocRef = doc(
        firestore,
        "users",
        activeUid,
        "bookshelves",
        shelfId
      );
      const bookDocRef = doc(
        firestore,
        "users",
        activeUid,
        "bookshelves",
        shelfId,
        "books",
        snapshot.id
      );

      try {
        if (include) {
          await setDoc(bookDocRef, {
            id: snapshot.id,
            bookid: snapshot.id,
            volumeInfo: {
              title: snapshot.title,
              subtitle: snapshot.subtitle,
              authors: snapshot.authors,
              categories: snapshot.categories,
              pageCount: snapshot.pageCount,
              publishedDate: snapshot.publishedDate,
              averageRating: snapshot.averageRating,
              imageLinks: snapshot.coverUrl
                ? { thumbnail: snapshot.coverUrl }
                : undefined,
            },
            addedAt: serverTimestamp(),
          });
          await updateDoc(shelfDocRef, { bookCount: increment(1) });
        } else {
          await deleteDoc(bookDocRef);
          await updateDoc(shelfDocRef, { bookCount: increment(-1) });
        }
        return true;
      } catch (error) {
        // Roll back optimistic state only if the same user is still active
        if (activeUidRef.current === activeUid) {
          setCustomShelfBooks((prev) => ({ ...prev, [shelfId]: prevShelfIds }));
          setCustomShelves(prevShelves);
        }
        handleSyncError(
          include ? "add book to custom shelf" : "remove book from custom shelf",
          error
        );
        return false;
      }
    },
    [customShelfBooks, customShelves, ensureSignedIn, handleSyncError]
  );

  const toggleBookInCustomShelf = useCallback(
    async (
      shelfId: string,
      bookInput: Book | BookSnapshot
    ): Promise<boolean | null> => {
      if (!bookInput?.id) return null;
      const alreadyIn = (customShelfBooks[shelfId] ?? []).includes(bookInput.id);
      const ok = await setBookInCustomShelf(shelfId, bookInput, !alreadyIn);
      return ok ? !alreadyIn : null;
    },
    [customShelfBooks, setBookInCustomShelf]
  );

  const deleteCustomShelf = useCallback(
    async (shelfId: string): Promise<boolean> => {
      const activeUid = ensureSignedIn();
      if (!activeUid || !firestore || !shelfId) return false;

      const prevShelves = customShelves;
      const prevBooks = customShelfBooks;
      setCustomShelves((prev) => prev.filter((s) => s.id !== shelfId));
      setCustomShelfBooks((prev) => {
        const copy = { ...prev };
        delete copy[shelfId];
        return copy;
      });

      try {
        const booksRef = collection(
          firestore,
          "users",
          activeUid,
          "bookshelves",
          shelfId,
          "books"
        );
        const booksSnap = await getDocs(booksRef);
        const batch = writeBatch(firestore);
        booksSnap.docs.forEach((d) => batch.delete(d.ref));
        batch.delete(
          doc(firestore, "users", activeUid, "bookshelves", shelfId)
        );
        await batch.commit();
        return true;
      } catch (error) {
        if (activeUidRef.current === activeUid) {
          setCustomShelves(prevShelves);
          setCustomShelfBooks(prevBooks);
        }
        handleSyncError("delete custom bookshelf", error);
        return false;
      }
    },
    [customShelves, customShelfBooks, ensureSignedIn, handleSyncError]
  );

  const isHydrated = mounted && !authLoading && (!uid || syncReady);
  const isSyncing = Boolean(authLoading || (uid && !syncReady));

  const value = useMemo<ReaderStoreContextValue>(
    () => ({
      isHydrated,
      isSyncing,
      isAuthenticated,
      hydration,
      retrySync,
      data,
      shelfCounts,
      addToShelf,
      moveToShelf,
      removeFromShelf,
      getShelfEntry,
      getShelfForBook,
      getBooksByShelf,
      favouriteCount,
      toggleFavourite,
      isFavourite,
      getFavourites,
      updateProgress,
      getBookProgress,
      totalPagesLogged,
      schedule: data.schedule,
      currentWeek,
      streaks,
      dailyPagesPace,
      setDailyGoal,
      toggleReadingDay,
      markTodayRead,
      isDayCompleted,
      notes: data.notes,
      addBookNote,
      updateBookNote,
      deleteBookNote,
      getNotesForBook,
      customShelves,
      customShelfMembership,
      getCustomShelfIdsForBook,
      createCustomShelf,
      setBookInCustomShelf,
      toggleBookInCustomShelf,
      deleteCustomShelf,
      promptSignIn,
    }),
    [
      isHydrated,
      isSyncing,
      isAuthenticated,
      hydration,
      retrySync,
      data,
      shelfCounts,
      addToShelf,
      moveToShelf,
      removeFromShelf,
      getShelfEntry,
      getShelfForBook,
      getBooksByShelf,
      favouriteCount,
      toggleFavourite,
      isFavourite,
      getFavourites,
      updateProgress,
      getBookProgress,
      totalPagesLogged,
      currentWeek,
      streaks,
      dailyPagesPace,
      setDailyGoal,
      toggleReadingDay,
      markTodayRead,
      isDayCompleted,
      addBookNote,
      updateBookNote,
      deleteBookNote,
      getNotesForBook,
      customShelves,
      customShelfMembership,
      getCustomShelfIdsForBook,
      createCustomShelf,
      setBookInCustomShelf,
      toggleBookInCustomShelf,
      deleteCustomShelf,
      promptSignIn,
    ]
  );

  return React.createElement(ReaderStoreContext.Provider, { value }, children);
}

export function useReaderStore(): ReaderStoreContextValue {
  const context = useContext(ReaderStoreContext);
  if (!context) {
    throw new Error("useReaderStore must be used within a ReaderStoreProvider");
  }
  return context;
}

export default useReaderStore;
