import { searchGoogleBooks } from "../../../../../lib/googleBooks";
import { sanitizeLangRestrict, stripControlChars } from "../../../../../lib/rateLimit";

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
    return res.status(405).json({ message: "Method not allowed" });
  }

  const { query, orderBy, filter, langRestrict } = req.query ?? {};
  const rawQuery = Array.isArray(query) ? query[0] : query;
  const cleanQuery =
    typeof rawQuery === "string" ? stripControlChars(rawQuery).slice(0, 200) : "";

  if (!cleanQuery) {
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
      country: "SG",
      includeRaw: true,
    });

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=900, stale-while-revalidate=1800"
    );

    return res.status(200).json({
      items: result.rawItems || [],
      books: result.books,
      totalItems: result.totalItems,
    });
  } catch (error) {
    console.error("Error fetching volumes:", error);
    return res
      .status(500)
      .json({ items: [], books: [], totalItems: 0, message: "Failed to fetch volumes" });
  }
}
