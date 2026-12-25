import { searchGoogleBooks } from "../../../../lib/googleBooks";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ message: "Method not allowed" });
  }

  try {
    const result = await searchGoogleBooks({
      query: { subject: "fantasy" },
      orderBy: "newest",
      printType: "books",
      maxResults: 6,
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
    console.error("Error fetching default volumes:", error);
    return res
      .status(500)
      .json({ items: [], books: [], totalItems: 0, message: "Failed to fetch volumes" });
  }
}
