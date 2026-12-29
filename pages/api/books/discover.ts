import type { NextApiRequest, NextApiResponse } from "next";
import {
  GoogleBooksUpstreamError,
  sanitizeRequestId,
  searchGoogleBooks,
  type GoogleBooksFilter,
  type GoogleBooksOrderBy,
  type GoogleBooksPrintType,
} from "../../../lib/googleBooks";
import { sanitizeLangRestrict, stripControlChars } from "../../../lib/rateLimit";

const VALID_ORDER_BY: ReadonlySet<string> = new Set(["relevance", "newest"]);
const VALID_PRINT_TYPES: ReadonlySet<string> = new Set([
  "all",
  "books",
  "magazines",
]);
const VALID_FILTERS: ReadonlySet<string> = new Set([
  "partial",
  "full",
  "free-ebooks",
  "paid-ebooks",
  "ebooks",
]);

const MAX_QUERY_LEN = 200;

function readSingle(
  value: string | string[] | undefined,
  maxLen = MAX_QUERY_LEN
): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return undefined;
  const cleaned = stripControlChars(raw).slice(0, maxLen);
  return cleaned || undefined;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.setHeader("Cache-Control", "no-store");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const q = readSingle(req.query.q);
  const subject = readSingle(req.query.subject, 80);
  const inauthor = readSingle(req.query.inauthor, 100);
  const intitle = readSingle(req.query.intitle, 150);
  const isbn = readSingle(req.query.isbn, 32);

  if (!q && !subject && !inauthor && !intitle && !isbn) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(400).json({
      books: [],
      totalItems: 0,
      message:
        "Provide at least one query parameter (q, subject, inauthor, intitle, isbn).",
    });
  }

  const orderByParam = readSingle(req.query.orderBy, 20);
  const printTypeParam = readSingle(req.query.printType, 20);
  const filterParam = readSingle(req.query.filter, 20);
  const langRestrict = sanitizeLangRestrict(
    Array.isArray(req.query.langRestrict)
      ? req.query.langRestrict[0]
      : req.query.langRestrict
  );
  const countryRaw = readSingle(req.query.country, 4);
  const country =
    countryRaw && /^[A-Z]{2}$/i.test(countryRaw)
      ? countryRaw.toUpperCase()
      : undefined;

  const maxResultsRaw = readSingle(req.query.maxResults, 6);
  const startIndexRaw = readSingle(req.query.startIndex, 6);

  const parsedMax = maxResultsRaw ? Number.parseInt(maxResultsRaw, 10) : 16;
  const parsedStart = startIndexRaw ? Number.parseInt(startIndexRaw, 10) : 0;

  const maxResults = Number.isFinite(parsedMax)
    ? Math.min(40, Math.max(1, parsedMax))
    : 16;
  const startIndex = Number.isFinite(parsedStart)
    ? Math.min(1000, Math.max(0, parsedStart))
    : 0;

  const strictQualityParam = readSingle(req.query.strictQuality, 10);
  const strictQuality = strictQualityParam !== "false";

  const started = Date.now();
  let requestId: string | null = null;

  try {
    requestId = sanitizeRequestId(req.headers["x-request-id"]);
    res.setHeader("X-Request-Id", requestId);

    const result = await searchGoogleBooks({
      query: { q, subject, inauthor, intitle, isbn },
      orderBy:
        orderByParam && VALID_ORDER_BY.has(orderByParam)
          ? (orderByParam as GoogleBooksOrderBy)
          : isbn || inauthor
          ? "relevance"
          : "newest",
      printType:
        printTypeParam && VALID_PRINT_TYPES.has(printTypeParam)
          ? (printTypeParam as GoogleBooksPrintType)
          : "books",
      filter:
        filterParam && VALID_FILTERS.has(filterParam)
          ? (filterParam as GoogleBooksFilter)
          : undefined,
      langRestrict,
      country,
      strictQuality,
      targetCount: maxResults,
      maxResults,
      startIndex,
    });

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=3600, stale-while-revalidate=86400"
    );
    return res.status(200).json(result);
  } catch (error) {
    const safeRequestId = requestId || sanitizeRequestId();
    const upstream = error instanceof GoogleBooksUpstreamError;
    const status = upstream ? error.status : 500;
    console.error(
      JSON.stringify({
        evt: "books_discover_error",
        requestId: safeRequestId,
        status,
        message: error instanceof Error ? error.message : String(error),
        latencyMs: Date.now() - started,
        ...(upstream ? error.meta : {}),
      })
    );
    res.setHeader("Cache-Control", "no-store");
    return res.status(status).json({
      books: [],
      totalItems: 0,
      requestId: safeRequestId,
      message:
        status === 429
          ? "Google Books quota reached. Please try again shortly."
          : "Failed to query the book catalog. Please try again shortly.",
    });
  }
}
