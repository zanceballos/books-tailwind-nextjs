import { getGoogleBookById } from "../../../../lib/googleBooks";
import { isValidBookId } from "../../../../lib/rateLimit";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const rawId = Array.isArray(req.query.bookid)
    ? req.query.bookid[0]
    : req.query.bookid;
  if (!isValidBookId(rawId)) {
    return res.status(400).json({ message: "Invalid book ID" });
  }

  try {
    const { book, raw } = await getGoogleBookById(rawId.trim(), {
      country: "SG",
      includeRaw: true,
    });

    if (!book || !raw) {
      return res.status(404).json({ message: "Book not found" });
    }

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=3600, stale-while-revalidate=7200"
    );

    // Preserve legacy raw Google Books fields while exposing normalized `book`
    return res.status(200).json({
      ...raw,
      book,
    });
  } catch (error) {
    console.error("Error fetching book details:", error);
    return res.status(500).json({ message: "Failed to fetch book details" });
  }
}
