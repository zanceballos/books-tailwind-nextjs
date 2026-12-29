import { searchGoogleBooks } from "../../../../lib/googleBooks";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.setHeader("Cache-Control", "no-store");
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
      "public, s-maxage=3600, stale-while-revalidate=86400"
    );

    return res.status(200).json({
      items: result.rawItems || [],
      books: result.books,
      totalItems: result.totalItems,
    });
  } catch (error) {
    const status = error?.name === "GoogleBooksUpstreamError" ? error.status : 500;
    console.error("Error fetching default volumes:", error);
    res.setHeader("Cache-Control", "no-store");
    return res
      .status(status)
      .json({ items: [], books: [], totalItems: 0, message: "Failed to fetch volumes" });
  }
}
