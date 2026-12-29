import { searchGoogleBooks } from "../../../../lib/googleBooks";
import { sanitizeLangRestrict, stripControlChars } from "../../../../lib/rateLimit";

const VALID_FILTERS = new Set([
  "partial",
  "full",
  "free-ebooks",
  "paid-ebooks",
  "ebooks",
]);

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.setHeader("Cache-Control", "no-store");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const { query, orderBy, filter, langRestrict } = req.query ?? {};
  const rawQuery = Array.isArray(query) ? query[0] : query;
  const cleanQuery =
    typeof rawQuery === "string" ? stripControlChars(rawQuery).slice(0, 200) : "";

  if (!cleanQuery) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(400).json({ items: [], books: [], totalItems: 0 });
  }

  const cleanFilter =
    typeof filter === "string" && VALID_FILTERS.has(filter) ? filter : undefined;
  const cleanLang = sanitizeLangRestrict(
    Array.isArray(langRestrict) ? langRestrict[0] : langRestrict
  );

  try {
    const result = await searchGoogleBooks({
      query: cleanQuery,
      orderBy: orderBy === "relevance" ? "relevance" : "newest",
      printType: "books",
      filter: cleanFilter,
      langRestrict: cleanLang,
      maxResults: 20,
      includeRaw: true,
    });

    const sortedRawItems = [...(result.rawItems || [])].sort((a, b) => {
      const dateA = new Date(a.volumeInfo?.publishedDate || "1000").getTime();
      const dateB = new Date(b.volumeInfo?.publishedDate || "1000").getTime();
      return (Number.isFinite(dateB) ? dateB : 0) - (Number.isFinite(dateA) ? dateA : 0);
    });

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=3600, stale-while-revalidate=86400"
    );

    return res.status(200).json({
      items: sortedRawItems,
      books: result.books,
      totalItems: result.totalItems,
    });
  } catch (error) {
    const status = error?.name === "GoogleBooksUpstreamError" ? error.status : 500;
    console.error("Error searching books:", error);
    res.setHeader("Cache-Control", "no-store");
    return res
      .status(status)
      .json({ items: [], books: [], totalItems: 0, message: "Failed to search books" });
  }
}
