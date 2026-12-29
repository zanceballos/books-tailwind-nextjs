import {
  getGoogleBookById,
  GoogleBooksUpstreamError,
  sanitizeRequestId,
} from "../../../../lib/googleBooks";
import { isValidBookId } from "../../../../lib/rateLimit";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.setHeader("Cache-Control", "no-store");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const rawId = Array.isArray(req.query.bookid)
    ? req.query.bookid[0]
    : req.query.bookid;
  if (!isValidBookId(rawId)) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(400).json({ message: "Invalid book ID" });
  }

  const started = Date.now();
  let requestId = null;

  try {
    requestId = sanitizeRequestId(req.headers["x-request-id"]);
    res.setHeader("X-Request-Id", requestId);

    const { book, raw } = await getGoogleBookById(rawId.trim(), {
      country: "SG",
      includeRaw: true,
      requestId,
    });

    if (!book || !raw) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(404).json({ message: "Book not found", requestId });
    }

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=86400, stale-while-revalidate=604800"
    );

    // Preserve legacy raw Google Books fields while exposing normalized `book`
    return res.status(200).json({
      ...raw,
      book,
    });
  } catch (error) {
    const safeRequestId = requestId || sanitizeRequestId();
    const upstream = error instanceof GoogleBooksUpstreamError;
    const status = upstream ? error.status : 500;
    console.error(
      JSON.stringify({
        evt: "book_details_error",
        requestId: safeRequestId,
        bookId: rawId.trim(),
        status,
        message: error?.message,
        latencyMs: Date.now() - started,
        ...(upstream ? error.meta : {}),
      })
    );
    res.setHeader("Cache-Control", "no-store");
    return res
      .status(status)
      .json({ message: "Failed to fetch book details", requestId: safeRequestId });
  }
}
