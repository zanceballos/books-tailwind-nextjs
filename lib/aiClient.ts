/**
 * Client-side AI Helpers with In-Memory + Shared Firestore Caching
 *
 * Ensures identical book insights or vibe queries are served instantaneously
 * without consuming AI quotas, attaches Firebase auth tokens when signed in
 * (for higher daily quotas), and surfaces structured HTTP 429 rate-limit errors.
 */

import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, firestore } from "../config/firebase";
import type { Book } from "./googleBooks";
import type { BookInsightInput, BookInsights, VibeBookSearchResult } from "./ai";

const INSIGHTS_CACHE_PREFIX = "bookify:ai:insights:v1:";
const VIBE_CACHE_PREFIX = "bookify:ai:vibe:v2:";
const INSIGHTS_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours in-memory
const VIBE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours in-memory

export const MAX_AI_PROMPT_CHARS = 240;
export const JAWA_RATE_LIMIT_MESSAGE =
  "Uttini! The Sandcrawler needs a breather. Try again in a minute.";

export class ApiRateLimitError extends Error {
  status = 429;
  retryAfter: number;
  reason?: string;

  constructor(message: string, retryAfter = 60, reason?: string) {
    super(message);
    this.name = "ApiRateLimitError";
    this.retryAfter = Math.max(5, Math.min(3600, Math.round(retryAfter)));
    this.reason = reason;
  }
}

export function isRateLimitError(error: unknown): error is ApiRateLimitError {
  return (
    error instanceof ApiRateLimitError ||
    (Boolean(error) &&
      typeof error === "object" &&
      (error as { status?: number }).status === 429)
  );
}

interface StoredCacheItem<T> {
  data: T;
  expiresAt: number;
}

const memoryCache = new Map<string, StoredCacheItem<unknown>>();

function readMemoryCache<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function writeMemoryCache<T>(key: string, data: T, ttlMs: number): void {
  memoryCache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs,
  });
}

function normalizePromptKey(prompt: string): string {
  return prompt.trim().toLowerCase().replace(/\s+/g, " ");
}

async function buildAiHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  try {
    const user = auth?.currentUser;
    if (user && typeof user.getIdToken === "function") {
      const token = await user.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
  } catch {
    // Proceed as guest if token retrieval fails
  }

  return headers;
}

function parseRetryAfter(res: Response, body?: { retryAfter?: unknown }): number {
  if (typeof body?.retryAfter === "number" && Number.isFinite(body.retryAfter)) {
    return body.retryAfter;
  }
  const header = res.headers.get("Retry-After");
  if (header) {
    const parsed = Number.parseInt(header, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 60;
}

async function readFirestoreBookInsights(
  bookId: string
): Promise<BookInsights | null> {
  if (!firestore || !/^[A-Za-z0-9_-]{1,64}$/.test(bookId)) return null;
  try {
    const snap = await getDoc(doc(firestore, "bookInsights", bookId));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    if (typeof raw.hook !== "string" || !raw.hook.trim()) return null;

    return {
      hook: raw.hook.trim(),
      bestFor: Array.isArray(raw.bestFor)
        ? raw.bestFor.filter((x): x is string => typeof x === "string")
        : [],
      vibes: Array.isArray(raw.vibes)
        ? raw.vibes.filter((x): x is string => typeof x === "string")
        : [],
      pacing:
        typeof raw.pacing === "string" && raw.pacing.trim()
          ? raw.pacing.trim()
          : "Steady",
      similarQueries: Array.isArray(raw.similarQueries)
        ? raw.similarQueries.filter((x): x is string => typeof x === "string")
        : [],
      model: "firestore-cache",
      cached: true,
    };
  } catch {
    return null;
  }
}

async function persistFirestoreBookInsights(
  bookId: string,
  insights: BookInsights
): Promise<void> {
  if (
    !firestore ||
    !auth?.currentUser ||
    !/^[A-Za-z0-9_-]{1,64}$/.test(bookId)
  ) {
    return;
  }

  try {
    const ref = doc(firestore, "bookInsights", bookId);
    const existing = await getDoc(ref);
    if (existing.exists()) return;

    await setDoc(ref, {
      hook: insights.hook.slice(0, 600),
      bestFor: insights.bestFor.slice(0, 4).map((s) => s.slice(0, 140)),
      vibes: insights.vibes.slice(0, 5).map((s) => s.slice(0, 60)),
      pacing: insights.pacing.slice(0, 100),
      similarQueries: insights.similarQueries
        .slice(0, 4)
        .map((s) => s.slice(0, 80)),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal: server-side cache still covers subsequent hits
  }
}

/**
 * Checks zero-cost caches only (in-memory -> Firestore `bookInsights/{bookId}` ->
 * server cache via GET). Never invokes an LLM or spends AI tokens.
 */
export async function getCachedBookInsightsClient(
  book: BookInsightInput,
  options?: { signal?: AbortSignal }
): Promise<BookInsights | null> {
  const cleanId = book.id?.trim();
  const keySlug = cleanId || normalizePromptKey(book.title);
  const cacheKey = `${INSIGHTS_CACHE_PREFIX}${keySlug}`;

  const memHit = readMemoryCache<BookInsights>(cacheKey);
  if (memHit) {
    return { ...memHit, cached: true };
  }

  if (cleanId) {
    const firestoreHit = await readFirestoreBookInsights(cleanId);
    if (firestoreHit) {
      writeMemoryCache(cacheKey, firestoreHit, INSIGHTS_TTL_MS);
      return firestoreHit;
    }

    try {
      const res = await fetch(
        `/api/ai/book-insights?id=${encodeURIComponent(cleanId)}`,
        {
          method: "GET",
          signal: options?.signal,
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { insights?: BookInsights | null };
        if (data?.insights) {
          writeMemoryCache(cacheKey, data.insights, INSIGHTS_TTL_MS);
          return { ...data.insights, cached: true };
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") throw err;
    }
  }

  return null;
}

/**
 * Fetches spoiler-free book insights with in-memory, Firestore, and server-side caching.
 */
export async function fetchBookInsights(
  book: BookInsightInput,
  options?: { signal?: AbortSignal; forceRefresh?: boolean }
): Promise<BookInsights> {
  const cleanId = book.id?.trim();
  const keySlug = cleanId || normalizePromptKey(book.title);
  const cacheKey = `${INSIGHTS_CACHE_PREFIX}${keySlug}`;

  if (!options?.forceRefresh) {
    const cached = await getCachedBookInsightsClient(book, {
      signal: options?.signal,
    });
    if (cached) {
      return cached;
    }
  }

  const headers = await buildAiHeaders();
  const res = await fetch("/api/ai/book-insights", {
    method: "POST",
    headers,
    signal: options?.signal,
    body: JSON.stringify({
      id: cleanId,
      title: book.title.slice(0, 180),
      authors: book.authors?.slice(0, 2) ?? [],
      categories: book.categories?.slice(0, 3) ?? [],
      description: (book.description ?? "").slice(0, 400),
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 429) {
      throw new ApiRateLimitError(
        err?.message || JAWA_RATE_LIMIT_MESSAGE,
        parseRetryAfter(res, err),
        err?.reason
      );
    }
    throw new Error(
      err?.message || `Failed to load book insights (${res.status})`
    );
  }

  const insights = (await res.json()) as BookInsights;
  writeMemoryCache(cacheKey, insights, INSIGHTS_TTL_MS);

  // Share freshly generated insights into global Firestore cache (fire-and-forget)
  if (cleanId && !insights.cached) {
    void persistFirestoreBookInsights(cleanId, insights);
  }

  return insights;
}

/**
 * Translates a reader mood into verified Google Books recommendations with in-memory caching.
 */
export async function fetchVibeSearch(
  prompt: string,
  options?: {
    verify?: boolean;
    langRestrict?: string;
    signal?: AbortSignal;
    forceRefresh?: boolean;
  }
): Promise<VibeBookSearchResult> {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) {
    throw new Error("Please describe a reading mood first.");
  }
  if (cleanPrompt.length > MAX_AI_PROMPT_CHARS) {
    throw new Error(
      `Please keep your mood prompt under ${MAX_AI_PROMPT_CHARS} characters.`
    );
  }

  const verify = options?.verify !== false;
  const cacheKey = `${VIBE_CACHE_PREFIX}${verify ? "books:" : "queries:"}${normalizePromptKey(
    cleanPrompt
  )}`;

  if (!options?.forceRefresh) {
    const cached = readMemoryCache<VibeBookSearchResult>(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }
  }

  const headers = await buildAiHeaders();
  const res = await fetch("/api/ai/vibe-search", {
    method: "POST",
    headers,
    signal: options?.signal,
    body: JSON.stringify({
      prompt: cleanPrompt,
      verify,
      langRestrict: options?.langRestrict ?? "en",
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 429) {
      throw new ApiRateLimitError(
        err?.message || JAWA_RATE_LIMIT_MESSAGE,
        parseRetryAfter(res, err),
        err?.reason
      );
    }
    throw new Error(err?.message || `Failed to search by vibe (${res.status})`);
  }

  const data = (await res.json()) as VibeBookSearchResult;
  writeMemoryCache(cacheKey, data, VIBE_TTL_MS);
  return data;
}

/**
 * Convenience converter from a normalized `Book` to `BookInsightInput`.
 */
export function bookToInsightInput(book: Book): BookInsightInput {
  return {
    id: book.id,
    title: book.title,
    authors: book.authors,
    categories: book.categories,
    description: book.description,
  };
}
