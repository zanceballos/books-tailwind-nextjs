/**
 * Google Books API v1 Service & Typed Normalizer
 *
 * Guarantees high-quality browse lists via over-fetching + strict filtering,
 * safe high-res cover resolution (never forcing broken zoom levels), Open Library
 * ISBN fallback URLs, human-friendly metadata formatters, and server-side TTL caching.
 */

export interface RawGoogleImageLinks {
  smallThumbnail?: string;
  thumbnail?: string;
  small?: string;
  medium?: string;
  large?: string;
  extraLarge?: string;
}

export interface RawGoogleIndustryIdentifier {
  type?: string;
  identifier?: string;
}

export interface RawGoogleVolume {
  id?: string;
  volumeInfo?: {
    title?: string;
    subtitle?: string;
    authors?: string[];
    publisher?: string;
    publishedDate?: string;
    description?: string;
    industryIdentifiers?: RawGoogleIndustryIdentifier[];
    pageCount?: number;
    printedPageCount?: number;
    categories?: string[];
    averageRating?: number;
    ratingsCount?: number;
    imageLinks?: RawGoogleImageLinks;
    language?: string;
    maturityRating?: string;
    printType?: string;
    previewLink?: string;
    infoLink?: string;
  };
  saleInfo?: {
    country?: string;
    saleability?: string;
    isEbook?: boolean;
    listPrice?: { amount?: number; currencyCode?: string };
    retailPrice?: { amount?: number; currencyCode?: string };
    buyLink?: string;
  };
  accessInfo?: {
    viewability?: string;
    webReaderLink?: string;
    epub?: { isAvailable?: boolean };
    pdf?: { isAvailable?: boolean };
    publicDomain?: boolean;
  };
  searchInfo?: {
    textSnippet?: string;
  };
}

export interface BookAccess {
  viewability: string | null;
  webReaderLink: string | null;
  hasEpub: boolean;
  hasPdf: boolean;
  isPublicDomain: boolean;
}

export interface BookSale {
  isEbook: boolean;
  price: number | null;
  currency: string | null;
  buyLink: string | null;
}

export interface Book {
  id: string;
  title: string;
  subtitle: string | null;
  authors: string[];
  publisher: string | null;
  publishedDate: string | null;
  description: string;
  textSnippet: string | null;
  pageCount: number | null;
  estimatedReadingMinutes: number | null;
  categories: string[];
  averageRating: number | null;
  ratingsCount: number | null;
  language: string | null;
  maturityRating: string | null;
  isbn10: string | null;
  isbn13: string | null;
  coverUrl: string | null;
  thumbnailUrl: string | null;
  openLibraryCoverUrl: string | null;
  previewLink: string | null;
  infoLink: string | null;
  access: BookAccess;
  sale: BookSale;
}

export interface BookSnapshot {
  id: string;
  title: string;
  subtitle: string | null;
  authors: string[];
  coverUrl: string | null;
  openLibraryCoverUrl: string | null;
  isbn13?: string | null;
  isbn10?: string | null;
  pageCount: number | null;
  estimatedReadingMinutes: number | null;
  categories: string[];
  averageRating: number | null;
  publishedDate: string | null;
  previewLink: string | null;
  webReaderLink: string | null;
}

export type GoogleBooksOrderBy = "relevance" | "newest";
export type GoogleBooksPrintType = "all" | "books" | "magazines";
export type GoogleBooksFilter =
  | "partial"
  | "full"
  | "free-ebooks"
  | "paid-ebooks"
  | "ebooks";

export interface StructuredBookQuery {
  q?: string;
  subject?: string;
  inauthor?: string;
  intitle?: string;
  isbn?: string;
}

export interface GoogleBooksSearchOptions {
  query: string | StructuredBookQuery;
  orderBy?: GoogleBooksOrderBy;
  printType?: GoogleBooksPrintType;
  filter?: GoogleBooksFilter;
  langRestrict?: string;
  maxResults?: number;
  startIndex?: number;
  country?: string;
  /** Revalidate window in seconds (used for both in-memory TTL and Next fetch cache) */
  revalidate?: number;
  /** When true, also return cleaned raw Google volume objects for legacy callers */
  includeRaw?: boolean;
  /** When true, require valid cover image & real author and over-fetch cleanly */
  strictQuality?: boolean;
  /** Target output count after strict filtering (defaults to maxResults) */
  targetCount?: number;
}

export interface GoogleBooksSearchResult {
  books: Book[];
  rawItems?: RawGoogleVolume[];
  totalItems: number;
  query: string;
  cached: boolean;
}

export interface GoogleBookDetailResult {
  book: Book | null;
  raw?: RawGoogleVolume | null;
  cached: boolean;
}

const GOOGLE_BOOKS_BASE_URL = "https://www.googleapis.com/books/v1/volumes";

/**
 * Minimal field mask for list/search endpoints to reduce payload size.
 */
const LIST_FIELDS_PARAM =
  "totalItems,items(id,volumeInfo(title,subtitle,authors,publisher,publishedDate,description,industryIdentifiers,pageCount,categories,averageRating,ratingsCount,imageLinks,language,maturityRating,printType,previewLink,infoLink),saleInfo(isEbook,listPrice,retailPrice,buyLink),accessInfo(viewability,webReaderLink,epub/isAvailable,pdf/isAvailable,publicDomain),searchInfo/textSnippet)";

const MINUTES_PER_PAGE = 1.2;
const DEFAULT_SEARCH_TTL_SECONDS = 900; // 15 minutes
const DEFAULT_DETAIL_TTL_SECONDS = 3600; // 1 hour
const MAX_CACHE_ENTRIES = 300;
const UPSTREAM_TIMEOUT_MS = 8_000;
const PASSTHROUGH_STATUSES = new Set([400, 401, 403, 404, 429]);
const SAFE_REQUEST_ID_REGEX = /^[A-Za-z0-9._-]{1,64}$/;

let hasWarnedMissingApiKey = false;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const serverCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export function sanitizeRequestId(raw?: unknown): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (SAFE_REQUEST_ID_REGEX.test(trimmed)) {
      return trimmed;
    }
  }
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function getGoogleBooksApiKey(): string | null {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY?.trim() || "";
  if (!apiKey) {
    if (!hasWarnedMissingApiKey) {
      hasWarnedMissingApiKey = true;
      console.warn(
        JSON.stringify({
          evt: "google_books_missing_api_key",
          message:
            "GOOGLE_BOOKS_API_KEY is missing or empty; requests will fall back to Google's shared unauthenticated IP quota.",
        })
      );
    }
    return null;
  }
  return apiKey;
}

function mapUpstreamStatus(upstreamStatus: number): number {
  if (PASSTHROUGH_STATUSES.has(upstreamStatus)) {
    return upstreamStatus;
  }
  if (upstreamStatus >= 500) {
    return 502;
  }
  return 502;
}

function redactSecrets(text: string, secret: string | null): string {
  let out = text;
  if (secret) {
    out = out.split(secret).join("[REDACTED]");
  }
  return out.replace(/([?&]key=)[^&\s"']+/gi, "$1[REDACTED]");
}

async function fetchGoogleBooksJson<T extends { error?: { message?: string } }>(
  url: string,
  options: {
    revalidate: number;
    requestId: string;
    operation: "search" | "detail";
    bookId?: string;
    apiKey: string | null;
  }
): Promise<{ status: number; json: T | null; bodyText: string; latencyMs: number }> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: options.revalidate },
    } as RequestInit & { next?: { revalidate: number } });
  } catch (err) {
    const latencyMs = Date.now() - started;
    const aborted = (err as Error)?.name === "AbortError";
    const status = aborted ? 504 : 502;
    const message = aborted
      ? "Google Books request timed out"
      : "Google Books unreachable";
    const meta = {
      requestId: options.requestId,
      operation: options.operation,
      upstreamStatus: null,
      latencyMs,
      ...(options.bookId ? { bookId: options.bookId } : {}),
    };
    console.error(
      JSON.stringify({
        evt: "google_books_upstream_error",
        status,
        message,
        ...meta,
      })
    );
    throw new GoogleBooksUpstreamError(status, message, meta);
  } finally {
    clearTimeout(timer);
  }

  const latencyMs = Date.now() - started;
  if (options.operation === "detail" && response.status === 404) {
    return { status: 404, json: null, bodyText: "", latencyMs };
  }

  const bodyText = await response.text().catch(() => "");
  let json: T | null = null;
  try {
    json = bodyText ? (JSON.parse(bodyText) as T) : null;
  } catch {
    json = null;
  }

  if (!response.ok || !json || json.error) {
    const mappedStatus = response.ok ? 502 : mapUpstreamStatus(response.status);
    const bodySnippet = redactSecrets(bodyText, options.apiKey).slice(0, 300);
    const errorMessage = redactSecrets(
      json?.error?.message || `Google Books returned ${response.status}`,
      options.apiKey
    );
    const meta = {
      requestId: options.requestId,
      operation: options.operation,
      upstreamStatus: response.status,
      latencyMs,
      bodySnippet,
      ...(options.bookId ? { bookId: options.bookId } : {}),
    };
    console.error(
      JSON.stringify({
        evt: "google_books_upstream_error",
        status: mappedStatus,
        message: errorMessage,
        ...meta,
      })
    );
    throw new GoogleBooksUpstreamError(mappedStatus, errorMessage, meta);
  }

  return { status: response.status, json, bodyText, latencyMs };
}

function getCached<T>(key: string): T | null {
  const entry = serverCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    serverCache.delete(key);
    return null;
  }
  serverCache.delete(key);
  serverCache.set(key, entry);
  return entry.value as T;
}

function setCached<T>(key: string, value: T, ttlSeconds: number): void {
  if (ttlSeconds <= 0) return;
  if (serverCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = serverCache.keys().next().value;
    if (oldestKey) serverCache.delete(oldestKey);
  }
  serverCache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&mdash;": "—",
  "&ndash;": "–",
  "&hellip;": "…",
  "&rsquo;": "’",
  "&lsquo;": "‘",
  "&rdquo;": "”",
  "&ldquo;": "“",
};

/**
 * Strips HTML markup (including scripts, iframes, embeds, and inline handlers)
 * and decodes entities into clean readable plain text.
 */
export function sanitizeBookHtml(input?: string | null): string {
  if (!input || typeof input !== "string") return "";

  let text = input
    .replace(
      /<(script|style|iframe|object|embed|svg|noscript)[^>]*>[\s\S]*?<\/\1>/gi,
      " "
    )
    .replace(/<(script|style|iframe|object|embed|svg)[^>]*\/?>/gi, " ")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|h[1-6]|blockquote)\s*>/gi, "\n\n")
    .replace(/<\s*li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/javascript\s*:/gi, "");

  text = text
    .replace(
      /&(amp|lt|gt|quot|apos|nbsp|mdash|ndash|hellip|rsquo|lsquo|rdquo|ldquo|#39);/gi,
      (match) => NAMED_HTML_ENTITIES[match.toLowerCase()] ?? match
    )
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code >= 32 ? String.fromCharCode(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code >= 32 ? String.fromCharCode(code) : "";
    });

  // Second pass cleans stray HTML tags that arrived double-encoded (e.g. &lt;i&gt;, &lt;/p&gt;)
  text = text
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|h[1-6]|blockquote)\s*>/gi, "\n\n")
    .replace(
      /<\/?\s*(i|em|b|strong|p|br|div|span|ul|ol|li|u|s|sub|sup|h[1-6]|blockquote|a|font|center)\b[^>]*>/gi,
      ""
    );

  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export interface DescriptionSegment {
  text: string;
  italic?: boolean;
  bold?: boolean;
}

/**
 * Cleans stray HTML artifacts and raw markdown emphasis markers (`*...*`, `**...**`)
 * into plain readable text for AI prompts, meta descriptions, or single-line previews.
 */
export function stripDescriptionMarkdown(input?: string | null): string {
  const clean = sanitizeBookHtml(input);
  if (!clean) return "";

  return clean
    .replace(/\*\*\*([\s\S]+?)\*\*\*/g, "$1")
    .replace(/\*\*([\s\S]+?)\*\*/g, "$1")
    .replace(/\*([^\s*](?:[^*\n]*[^\s*])?)\*/g, "$1")
    .replace(/(^|[\s([{"“‘])\*+(?=\S)/gm, "$1")
    .replace(/(?<=\S)\*+(?=$|[\s.,;:!?)\]}"”’])/gm, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Parses Google Books descriptions into clean plain/italic/bold segments so
 * publisher markdown emphasis (e.g. `*This special paperback edition...*`)
 * renders cleanly without literal asterisks, even when truncated mid-sentence.
 */
export function parseFormattedDescription(
  input?: string | null,
  maxLength?: number
): { segments: DescriptionSegment[]; truncated: boolean } {
  const clean = sanitizeBookHtml(input);
  if (!clean) return { segments: [], truncated: false };

  const pattern =
    /\*\*\*([^\s*](?:[^*\n]*[^\s*])?)\*\*\*|\*\*([^\s*](?:[^*\n]*[^\s*])?)\*\*|\*([^\s*](?:[^*\n]*[^\s*])?)\*/g;

  const rawSegments: DescriptionSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushCleanedPlain = (chunk: string) => {
    if (!chunk) return;
    const stripped = chunk
      .replace(/(^|[\s([{"“‘])\*+(?=\S)/gm, "$1")
      .replace(/(?<=\S)\*+(?=$|[\s.,;:!?)\]}"”’])/gm, "");
    if (stripped) rawSegments.push({ text: stripped });
  };

  while ((match = pattern.exec(clean)) !== null) {
    if (match.index > lastIndex) {
      pushCleanedPlain(clean.slice(lastIndex, match.index));
    }

    if (match[1]) {
      rawSegments.push({ text: match[1], bold: true, italic: true });
    } else if (match[2]) {
      rawSegments.push({ text: match[2], bold: true });
    } else if (match[3]) {
      rawSegments.push({ text: match[3], italic: true });
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < clean.length) {
    pushCleanedPlain(clean.slice(lastIndex));
  }

  const totalLength = rawSegments.reduce((sum, seg) => sum + seg.text.length, 0);
  if (!maxLength || totalLength <= maxLength) {
    return { segments: rawSegments, truncated: false };
  }

  const clipped: DescriptionSegment[] = [];
  let remaining = maxLength;
  for (const seg of rawSegments) {
    if (remaining <= 0) break;
    if (seg.text.length <= remaining) {
      clipped.push(seg);
      remaining -= seg.text.length;
    } else {
      const sliced = seg.text.slice(0, remaining).trimEnd();
      if (sliced) {
        clipped.push({ ...seg, text: `${sliced}…` });
      } else if (clipped.length > 0) {
        const prev = clipped[clipped.length - 1];
        clipped[clipped.length - 1] = {
          ...prev,
          text: `${prev.text.trimEnd()}…`,
        };
      }
      remaining = 0;
    }
  }

  return { segments: clipped, truncated: true };
}

/**
 * Cleans a Google Books image URL safely:
 * - Only allows http:// or https:// URLs (rejects javascript:/data:)
 * - Converts http:// -> https://
 * - Removes `&edge=curl`
 * - NEVER blindly forces zoom=0 or zoom=3 (which often yields grey placeholder PNGs)
 */
export function upgradeCoverUrl(url?: string | null): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;

  return trimmed
    .replace(/^http:\/\//i, "https://")
    .replace(/([?&])edge=curl(&|$)/gi, (_, sep, end) => (end === "&" ? sep : ""))
    .replace(/[?&]+$/, "");
}

/**
 * Selects the highest-resolution cover URL actually provided by Google Books.
 */
export function getHighResCoverUrl(
  imageLinks?: RawGoogleImageLinks | null
): string | null {
  if (!imageLinks) return null;

  const preferredOrder: Array<keyof RawGoogleImageLinks> = [
    "extraLarge",
    "large",
    "medium",
    "small",
    "thumbnail",
    "smallThumbnail",
  ];

  for (const key of preferredOrder) {
    const candidate = imageLinks[key];
    if (candidate && candidate.trim()) {
      return upgradeCoverUrl(candidate);
    }
  }

  return null;
}

/**
 * Generates an Open Library high-res ISBN cover fallback URL.
 */
export function getOpenLibraryCoverUrl(
  isbn13?: string | null,
  isbn10?: string | null
): string | null {
  const isbn = (isbn13 || isbn10 || "").replace(/[^0-9Xx]/g, "");
  if (!isbn) return null;
  return `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;
}

/**
 * Estimates reading time in minutes based on ~1.2 min/page.
 */
export function estimateReadingMinutes(
  pageCount?: number | null
): number | null {
  if (!pageCount || !Number.isFinite(pageCount) || pageCount <= 0) {
    return null;
  }
  return Math.max(1, Math.round(pageCount * MINUTES_PER_PAGE));
}

/**
 * Formats estimated reading minutes into a human-friendly string (e.g., "5h 50m").
 */
export function formatReadingTime(minutes?: number | null): string | null {
  if (!minutes || !Number.isFinite(minutes) || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

/**
 * Maps ISO language codes (e.g., "en") to human-readable names ("English").
 */
export function formatLanguageName(code?: string | null): string {
  if (!code || !code.trim()) return "Not specified";
  const normalized = code.trim().toLowerCase();
  try {
    if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
      const display = new Intl.DisplayNames(["en"], { type: "language" });
      const resolved = display.of(normalized);
      if (resolved) {
        return resolved.charAt(0).toUpperCase() + resolved.slice(1);
      }
    }
  } catch {
    // Fallback below
  }
  const fallbackMap: Record<string, string> = {
    en: "English",
    fr: "French",
    es: "Spanish",
    de: "German",
    ja: "Japanese",
    ko: "Korean",
    zh: "Chinese",
    it: "Italian",
    pt: "Portuguese",
    ms: "Malay",
    id: "Indonesian",
  };
  return fallbackMap[normalized] || normalized.toUpperCase();
}

/**
 * Maps raw Google Books maturityRating enums into human-friendly audience labels.
 */
export function formatAudienceRating(maturityRating?: string | null): string {
  if (!maturityRating) return "General Audience";
  const upper = maturityRating.toUpperCase();
  if (upper === "MATURE") return "Mature Readers";
  return "General Audience";
}

/**
 * Formats Google Books publishedDate strings cleanly ("2024-10-15" -> "Oct 2024", "2024" -> "2024").
 */
export function formatPublishedDate(dateStr?: string | null): string | null {
  if (!dateStr || !dateStr.trim()) return null;
  const cleaned = dateStr.trim();

  if (/^\d{4}$/.test(cleaned)) {
    return cleaned;
  }

  const ymMatch = cleaned.match(/^(\d{4})-(\d{2})(?:-\d{2})?/);
  if (ymMatch) {
    const year = Number(ymMatch[1]);
    const month = Number(ymMatch[2]);
    if (month >= 1 && month <= 12) {
      const date = new Date(Date.UTC(year, month - 1, 1));
      return date.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
    }
    return String(year);
  }

  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
  }

  return cleaned;
}

function extractIsbns(identifiers?: RawGoogleIndustryIdentifier[]): {
  isbn10: string | null;
  isbn13: string | null;
} {
  let isbn10: string | null = null;
  let isbn13: string | null = null;

  if (!Array.isArray(identifiers)) {
    return { isbn10, isbn13 };
  }

  for (const item of identifiers) {
    const id = item?.identifier?.trim();
    if (!id) continue;
    if (item.type === "ISBN_13" && !isbn13) {
      isbn13 = id;
    } else if (item.type === "ISBN_10" && !isbn10) {
      isbn10 = id;
    }
  }

  return { isbn10, isbn13 };
}

function cleanHttpsLink(url?: string | null): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed.replace(/^http:\/\//i, "https://"));
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

const INVALID_AUTHOR_PATTERNS = [
  /^unknown(\s+author)?$/i,
  /^anonymous$/i,
  /^various(\s+authors)?$/i,
  /^n\/a$/i,
];

function hasRealAuthor(authors: string[]): boolean {
  return authors.some(
    (author) =>
      author.trim().length > 1 &&
      !INVALID_AUTHOR_PATTERNS.some((pattern) => pattern.test(author.trim()))
  );
}

/**
 * Normalizes a raw Google Books API volume into the canonical `Book` type.
 * Returns `null` if the volume lacks a valid `id` or `title`.
 */
export function normalizeGoogleBook(raw?: RawGoogleVolume | null): Book | null {
  const id = raw?.id?.trim();
  const title = raw?.volumeInfo?.title?.trim();

  if (!id || !title) {
    return null;
  }

  const info = raw?.volumeInfo ?? {};
  const saleInfo = raw?.saleInfo ?? {};
  const accessInfo = raw?.accessInfo ?? {};

  const rawPageCount = info.printedPageCount ?? info.pageCount ?? null;
  const pageCount =
    typeof rawPageCount === "number" && rawPageCount > 0 ? rawPageCount : null;

  const { isbn10, isbn13 } = extractIsbns(info.industryIdentifiers);

  const coverUrl = getHighResCoverUrl(info.imageLinks);
  const thumbnailUrl = upgradeCoverUrl(
    info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail
  );
  const openLibraryCoverUrl = getOpenLibraryCoverUrl(isbn13, isbn10);

  const priceObj = saleInfo.retailPrice ?? saleInfo.listPrice;
  const price =
    typeof priceObj?.amount === "number" && Number.isFinite(priceObj.amount)
      ? priceObj.amount
      : null;

  const authors = Array.isArray(info.authors)
    ? info.authors.map((a) => a.trim()).filter(Boolean)
    : [];

  const categories = Array.isArray(info.categories)
    ? Array.from(
        new Set(
          info.categories
            .flatMap((cat) => cat.split("/"))
            .map((part) => part.trim())
            .filter(Boolean)
        )
      )
    : [];

  return {
    id,
    title,
    subtitle: info.subtitle?.trim() || null,
    authors,
    publisher: info.publisher?.trim() || null,
    publishedDate: info.publishedDate?.trim() || null,
    description: sanitizeBookHtml(info.description),
    textSnippet: raw?.searchInfo?.textSnippet
      ? sanitizeBookHtml(raw.searchInfo.textSnippet)
      : null,
    pageCount,
    estimatedReadingMinutes: estimateReadingMinutes(pageCount),
    categories,
    averageRating:
      typeof info.averageRating === "number" ? info.averageRating : null,
    ratingsCount:
      typeof info.ratingsCount === "number" ? info.ratingsCount : null,
    language: info.language?.trim() || null,
    maturityRating: info.maturityRating?.trim() || null,
    isbn10,
    isbn13,
    coverUrl,
    thumbnailUrl,
    openLibraryCoverUrl,
    previewLink: cleanHttpsLink(info.previewLink),
    infoLink: cleanHttpsLink(info.infoLink),
    access: {
      viewability: accessInfo.viewability || null,
      webReaderLink: cleanHttpsLink(accessInfo.webReaderLink),
      hasEpub: Boolean(accessInfo.epub?.isAvailable),
      hasPdf: Boolean(accessInfo.pdf?.isAvailable),
      isPublicDomain: Boolean(accessInfo.publicDomain),
    },
    sale: {
      isEbook: Boolean(saleInfo.isEbook),
      price,
      currency: priceObj?.currencyCode || null,
      buyLink: cleanHttpsLink(saleInfo.buyLink),
    },
  };
}

/**
 * Quality score used to prioritize complete, visually crisp books when slicing over-fetched results.
 */
function scoreBookQuality(book: Book): number {
  let score = 0;
  if (book.coverUrl) score += 5;
  if (hasRealAuthor(book.authors)) score += 4;
  if (book.description.length >= 60) score += 3;
  else if (book.description.length > 0 || book.textSnippet) score += 1;
  if (book.categories.length > 0) score += 2;
  if (book.pageCount && book.pageCount >= 40) score += 1;
  if (book.averageRating !== null) score += 2;
  if (book.isbn13 || book.isbn10) score += 1;
  return score;
}

/**
 * Normalizes and deduplicates a list of Google Books volumes, optionally enforcing
 * strict visual & metadata quality (cover image + real author).
 */
export function normalizeGoogleBooks(
  items?: RawGoogleVolume[] | null,
  options?: { strictQuality?: boolean }
): Book[] {
  if (!Array.isArray(items)) return [];

  const strict = options?.strictQuality ?? false;
  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const normalized: Book[] = [];

  for (const item of items) {
    const book = normalizeGoogleBook(item);
    if (!book) continue;
    if (strict) {
      const hasCover = Boolean(
        item?.volumeInfo?.imageLinks?.thumbnail ||
          item?.volumeInfo?.imageLinks?.smallThumbnail ||
          book.coverUrl
      );
      if (!hasCover) continue;
      if (!hasRealAuthor(book.authors)) continue;
    }

    if (seenIds.has(book.id)) continue;

    const primaryAuthor = (book.authors[0] || "").toLowerCase();
    const cleanTitle = book.title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const signature = `${cleanTitle}::${primaryAuthor}`;
    if (seenSignatures.has(signature)) continue;

    seenIds.add(book.id);
    seenSignatures.add(signature);
    normalized.push(book);
  }

  return normalized;
}

/**
 * Converts a full `Book` into a compact snapshot for Cloud Firestore shelves & favourites.
 */
export function toBookSnapshot(book: Book): BookSnapshot {
  return {
    id: book.id,
    title: book.title,
    subtitle: book.subtitle,
    authors: book.authors,
    coverUrl: book.coverUrl ?? book.thumbnailUrl,
    openLibraryCoverUrl: book.openLibraryCoverUrl,
    isbn13: book.isbn13,
    isbn10: book.isbn10,
    pageCount: book.pageCount,
    estimatedReadingMinutes: book.estimatedReadingMinutes,
    categories: book.categories.slice(0, 3),
    averageRating: book.averageRating,
    publishedDate: book.publishedDate,
    previewLink: book.previewLink,
    webReaderLink: book.access.webReaderLink,
  };
}

/**
 * Promotes a lightweight BookSnapshot into a `Book` compatible with QuickPreviewDrawer.
 */
export function snapshotToBook(snapshot: BookSnapshot): Book {
  return {
    id: snapshot.id,
    title: snapshot.title,
    subtitle: snapshot.subtitle,
    authors: snapshot.authors,
    publisher: null,
    publishedDate: snapshot.publishedDate,
    description: "",
    textSnippet: null,
    pageCount: snapshot.pageCount,
    estimatedReadingMinutes: snapshot.estimatedReadingMinutes,
    categories: snapshot.categories,
    averageRating: snapshot.averageRating,
    ratingsCount: null,
    language: null,
    maturityRating: null,
    isbn10: snapshot.isbn10 ?? null,
    isbn13: snapshot.isbn13 ?? null,
    coverUrl: snapshot.coverUrl,
    thumbnailUrl: snapshot.coverUrl,
    openLibraryCoverUrl:
      snapshot.openLibraryCoverUrl ??
      getOpenLibraryCoverUrl(snapshot.isbn13, snapshot.isbn10),
    previewLink: snapshot.previewLink,
    infoLink: null,
    access: {
      viewability: snapshot.webReaderLink ? "PARTIAL" : null,
      webReaderLink: snapshot.webReaderLink,
      hasEpub: false,
      hasPdf: false,
      isPublicDomain: false,
    },
    sale: {
      isEbook: false,
      price: null,
      currency: null,
      buyLink: null,
    },
  };
}

function formatQualifier(field: string, rawValue?: string): string | null {
  if (!rawValue) return null;
  const cleaned = rawValue.trim().replace(/^"+|"+$/g, "");
  if (!cleaned) return null;
  return /\s/.test(cleaned) ? `${field}:"${cleaned}"` : `${field}:${cleaned}`;
}

/**
 * Builds a Google Books `q` parameter from either a plain string or structured fields.
 */
export function buildGoogleBooksQuery(
  input: string | StructuredBookQuery
): string {
  if (typeof input === "string") {
    return input.trim();
  }

  const parts: string[] = [];
  if (input.q?.trim()) {
    parts.push(input.q.trim());
  }

  const intitle = formatQualifier("intitle", input.intitle);
  if (intitle) parts.push(intitle);

  const inauthor = formatQualifier("inauthor", input.inauthor);
  if (inauthor) parts.push(inauthor);

  const subject = formatQualifier("subject", input.subject);
  if (subject) parts.push(subject);

  if (input.isbn?.trim()) {
    const cleanIsbn = input.isbn.replace(/[^0-9Xx]/g, "");
    if (cleanIsbn) parts.push(`isbn:${cleanIsbn}`);
  }

  return parts.join(" ");
}

function cleanRawVolumeCovers(raw: RawGoogleVolume): RawGoogleVolume {
  if (!raw?.volumeInfo?.imageLinks) return raw;
  const bestCover = getHighResCoverUrl(raw.volumeInfo.imageLinks);
  const cleanedLinks: RawGoogleImageLinks = {
    ...raw.volumeInfo.imageLinks,
  };

  (Object.keys(cleanedLinks) as Array<keyof RawGoogleImageLinks>).forEach(
    (key) => {
      const upgraded = upgradeCoverUrl(cleanedLinks[key]);
      if (upgraded) cleanedLinks[key] = upgraded;
    }
  );

  if (bestCover && !cleanedLinks.thumbnail) {
    cleanedLinks.thumbnail = bestCover;
  }

  return {
    ...raw,
    volumeInfo: {
      ...raw.volumeInfo,
      imageLinks: cleanedLinks,
    },
  };
}

function buildSearchUrl(
  query: string,
  options: Omit<GoogleBooksSearchOptions, "query">,
  fetchCount: number
): { url: string; apiKey: string | null } {
  const params = new URLSearchParams();
  params.set("q", query);
  params.set("printType", options.printType ?? "books");
  params.set("orderBy", options.orderBy ?? "relevance");
  params.set("maxResults", String(Math.min(40, Math.max(1, fetchCount))));

  if (typeof options.startIndex === "number" && options.startIndex > 0) {
    params.set("startIndex", String(options.startIndex));
  }
  if (options.filter) {
    params.set("filter", options.filter);
  }
  if (options.langRestrict) {
    params.set("langRestrict", options.langRestrict);
  }
  if (options.country) {
    params.set("country", options.country);
  }

  params.set("fields", LIST_FIELDS_PARAM);

  const apiKey = getGoogleBooksApiKey();
  if (apiKey) {
    params.set("key", apiKey);
  }

  return { url: `${GOOGLE_BOOKS_BASE_URL}?${params.toString()}`, apiKey };
}

/**
 * Searches Google Books with structured query support, optional over-fetch +
 * strict cover/author quality filtering, deduplication, and server-side TTL caching.
 */
function parsePublishedDateMs(dateStr?: string | null): number {
  if (!dateStr || typeof dateStr !== "string") return 0;
  const trimmed = dateStr.trim();
  const match = trimmed.match(/^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?/);
  if (!match) return 0;
  const year = Number.parseInt(match[1], 10);
  const month = match[2] ? Math.min(12, Math.max(1, Number.parseInt(match[2], 10))) : 1;
  const day = match[3] ? Math.min(31, Math.max(1, Number.parseInt(match[3], 10))) : 1;
  if (!Number.isFinite(year) || year < 1000 || year > 2100) return 0;
  return Date.UTC(year, month - 1, day);
}

function isExactIsbnQuery(query: string | StructuredBookQuery): boolean {
  if (typeof query === "string") {
    const compact = query.replace(/[\s-]/g, "");
    return /^(?:97[89])?\d{9}[\dXx]$/.test(compact) || /^isbn:/i.test(query.trim());
  }
  return Boolean(query.isbn?.trim());
}

export async function searchGoogleBooks(
  options: GoogleBooksSearchOptions
): Promise<GoogleBooksSearchResult> {
  const query = buildGoogleBooksQuery(options.query);
  if (!query) {
    return {
      books: [],
      rawItems: options.includeRaw ? [] : undefined,
      totalItems: 0,
      query: "",
      cached: false,
    };
  }

  const effectiveOrderBy: GoogleBooksOrderBy = isExactIsbnQuery(options.query)
    ? "relevance"
    : options.orderBy ?? "newest";

  const strictQuality = options.strictQuality ?? false;
  const targetCount = options.targetCount ?? options.maxResults ?? 20;
  // Over-fetch when strictQuality is enabled so filtering leaves plenty of verified books
  const fetchCount = strictQuality
    ? Math.min(40, Math.max(36, targetCount * 3))
    : Math.min(40, Math.max(1, options.maxResults ?? 20));

  const revalidate = options.revalidate ?? DEFAULT_SEARCH_TTL_SECONDS;
  const cacheKey = `search:${JSON.stringify({
    query,
    orderBy: effectiveOrderBy,
    printType: options.printType ?? "books",
    filter: options.filter ?? null,
    langRestrict: options.langRestrict ?? null,
    maxResults: fetchCount,
    targetCount,
    strictQuality,
    startIndex: options.startIndex ?? 0,
    country: options.country ?? null,
  })}`;

  const cachedEntry = getCached<{
    books: Book[];
    rawItems: RawGoogleVolume[];
    totalItems: number;
  }>(cacheKey);

  if (cachedEntry) {
    return {
      books: cachedEntry.books,
      rawItems: options.includeRaw ? cachedEntry.rawItems : undefined,
      totalItems: cachedEntry.totalItems,
      query,
      cached: true,
    };
  }

  const inFlightKey = `inFlight:${cacheKey}`;
  let pending = inFlightRequests.get(inFlightKey) as
    | Promise<{
        books: Book[];
        rawItems: RawGoogleVolume[];
        totalItems: number;
      }>
    | undefined;

  if (!pending) {
    pending = (async () => {
      const requestId = sanitizeRequestId();

      const normalizeItems = (
        rawList: RawGoogleVolume[],
        enforceStrict: boolean
      ) => {
        const pairsBySig = new Map<
          string,
          { book: Book; raw: RawGoogleVolume; score: number; pubMs: number }
        >();
        const seenIds = new Set<string>();

        for (const item of rawList) {
          const normalized = normalizeGoogleBook(item);
          if (!normalized) continue;

          if (enforceStrict) {
            const hasCover = Boolean(
              item?.volumeInfo?.imageLinks?.thumbnail ||
                item?.volumeInfo?.imageLinks?.smallThumbnail ||
                normalized.coverUrl
            );
            if (!hasCover) continue;
            if (!hasRealAuthor(normalized.authors)) continue;
          }

          if (seenIds.has(normalized.id)) continue;
          seenIds.add(normalized.id);

          const cleanTitle = normalized.title
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, "")
            .replace(/\s+/g, " ")
            .trim();
          const sig = `${cleanTitle}::${(
            normalized.authors[0] || ""
          ).toLowerCase()}`;

          const candidate = {
            book: normalized,
            raw: cleanRawVolumeCovers(item),
            score: scoreBookQuality(normalized),
            pubMs: parsePublishedDateMs(normalized.publishedDate),
          };

          const existing = pairsBySig.get(sig);
          if (!existing) {
            pairsBySig.set(sig, candidate);
          } else if (
            effectiveOrderBy === "newest"
              ? candidate.pubMs > existing.pubMs ||
                (candidate.pubMs === existing.pubMs &&
                  candidate.score > existing.score)
              : candidate.score > existing.score ||
                (candidate.score === existing.score &&
                  candidate.pubMs > existing.pubMs)
          ) {
            // Deduplicate reissues/editions by keeping the fresher / richer edition
            pairsBySig.set(sig, candidate);
          }
        }

        return Array.from(pairsBySig.values())
          .sort((a, b) => {
            if (effectiveOrderBy === "newest") {
              if (b.pubMs !== a.pubMs) return b.pubMs - a.pubMs;
              return b.score - a.score;
            }
            if (b.score !== a.score) return b.score - a.score;
            return b.pubMs - a.pubMs;
          })
          .slice(0, targetCount);
      };

      const runUpstreamSearch = async (fetchOrderBy: GoogleBooksOrderBy) => {
        const { url, apiKey } = buildSearchUrl(
          query,
          { ...options, orderBy: fetchOrderBy },
          fetchCount
        );
        const { json } = await fetchGoogleBooksJson<{
          totalItems?: number;
          items?: RawGoogleVolume[];
          error?: { message?: string };
        }>(url, {
          revalidate,
          requestId,
          operation: "search",
          apiKey,
        });
        return json;
      };

      let json = await runUpstreamSearch(effectiveOrderBy);
      let rawList = json?.items ?? [];

      // Google Books returns 0 items for quoted multi-word inauthor:"..." with orderBy=newest.
      // Retry once with orderBy=relevance while preserving local newest-first sorting below.
      if (effectiveOrderBy === "newest" && rawList.length === 0) {
        const fallbackJson = await runUpstreamSearch("relevance");
        if ((fallbackJson?.items ?? []).length > 0) {
          json = fallbackJson;
          rawList = fallbackJson?.items ?? [];
        }
      }

      let orderedPairs = normalizeItems(rawList, strictQuality);
      // If strict cover/author filtering wiped out a non-empty upstream response, relax once.
      if (strictQuality && orderedPairs.length === 0 && rawList.length > 0) {
        orderedPairs = normalizeItems(rawList, false);
      }

      const books = orderedPairs.map((p) => p.book);
      const validRawItems = orderedPairs.map((p) => p.raw);

      const totalItems =
        typeof json?.totalItems === "number" ? json.totalItems : books.length;

      const entry = { books, rawItems: validRawItems, totalItems };
      setCached(cacheKey, entry, revalidate);
      return entry;
    })().finally(() => {
      inFlightRequests.delete(inFlightKey);
    });

    inFlightRequests.set(inFlightKey, pending);
  }

  const resolved = await pending;

  return {
    books: resolved.books,
    rawItems: options.includeRaw ? resolved.rawItems : undefined,
    totalItems: resolved.totalItems,
    query,
    cached: false,
  };
}

/**
 * Curated browse helper for Home, Explore, Trending & Genre carousels.
 * Always over-fetches (36-40) and strictly filters for valid covers & real authors.
 */
export async function searchCuratedBooks(
  query: string | StructuredBookQuery,
  options?: {
    limit?: number;
    orderBy?: GoogleBooksOrderBy;
    filter?: GoogleBooksFilter;
    langRestrict?: string;
    revalidate?: number;
  }
): Promise<Book[]> {
  try {
    const res = await searchGoogleBooks({
      query,
      orderBy: options?.orderBy ?? "relevance",
      printType: "books",
      filter: options?.filter,
      langRestrict: options?.langRestrict ?? "en",
      strictQuality: true,
      targetCount: options?.limit ?? 10,
      revalidate: options?.revalidate ?? DEFAULT_SEARCH_TTL_SECONDS,
    });
    return res.books;
  } catch (error) {
    console.error("searchCuratedBooks failed:", error);
    return [];
  }
}

export class GoogleBooksUpstreamError extends Error {
  constructor(
    public status: number,
    message: string,
    public meta: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = "GoogleBooksUpstreamError";
  }
}

/**
 * Fetches full volume details for a single Google Books ID (no field truncation).
 */
export async function getGoogleBookById(
  bookId: string,
  options?: {
    country?: string;
    revalidate?: number;
    includeRaw?: boolean;
    requestId?: string;
  }
): Promise<GoogleBookDetailResult> {
  const cleanId = bookId?.trim();
  if (!cleanId) {
    return { book: null, raw: null, cached: false };
  }

  const revalidate = options?.revalidate ?? DEFAULT_DETAIL_TTL_SECONDS;
  const country = options?.country;
  const cacheKey = `detail:${cleanId}:${country ?? "default"}`;

  const cachedEntry = getCached<{
    book: Book;
    raw: RawGoogleVolume;
  }>(cacheKey);

  if (cachedEntry) {
    return {
      book: cachedEntry.book,
      raw: options?.includeRaw ? cachedEntry.raw : undefined,
      cached: true,
    };
  }

  const inFlightKey = `inFlight:${cacheKey}`;
  let pending = inFlightRequests.get(inFlightKey) as
    | Promise<{ book: Book; raw: RawGoogleVolume } | null>
    | undefined;

  if (!pending) {
    const requestId = sanitizeRequestId(options?.requestId);
    pending = (async () => {
      const params = new URLSearchParams();
      params.set("projection", "full");
      if (country) params.set("country", country);

      const apiKey = getGoogleBooksApiKey();
      if (apiKey) params.set("key", apiKey);

      const url = `${GOOGLE_BOOKS_BASE_URL}/${encodeURIComponent(
        cleanId
      )}?${params.toString()}`;

      const { status, json } = await fetchGoogleBooksJson<
        RawGoogleVolume & { error?: { message?: string } }
      >(url, {
        revalidate,
        requestId,
        operation: "detail",
        bookId: cleanId,
        apiKey,
      });

      if (status === 404 || !json) {
        return null;
      }

      const book = normalizeGoogleBook(json);
      if (!book) {
        return null;
      }

      const cleanedRaw = cleanRawVolumeCovers(json);
      const entry = { book, raw: cleanedRaw };
      setCached(cacheKey, entry, revalidate);
      return entry;
    })().finally(() => {
      inFlightRequests.delete(inFlightKey);
    });

    inFlightRequests.set(inFlightKey, pending);
  }

  const resolved = await pending;
  if (!resolved) {
    return { book: null, raw: null, cached: false };
  }

  return {
    book: resolved.book,
    raw: options?.includeRaw ? resolved.raw : undefined,
    cached: false,
  };
}
