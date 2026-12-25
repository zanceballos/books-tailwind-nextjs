import { hasAnyAiKey, vibeToBookQueries } from "../../../lib/ai";
import { searchGoogleBooks } from "../../../lib/googleBooks";
import {
  enforceApiRateLimit,
  requireJsonBody,
  validateAiPrompt,
} from "../../../lib/rateLimit";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "16kb",
    },
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const body = requireJsonBody(req, res);
  if (!body) return;

  const queryCheck = validateAiPrompt(body.query, "search query");
  if (!queryCheck.ok) {
    return res.status(400).json({ books: [], message: queryCheck.message });
  }

  if (!hasAnyAiKey()) {
    return res.status(503).json({
      books: [],
      message: "AI search is currently unavailable.",
    });
  }

  const allowed = await enforceApiRateLimit(req, res, "vibe-search");
  if (!allowed) return;

  try {
    const vibe = await vibeToBookQueries(queryCheck.value);
    const settled = await Promise.allSettled(
      vibe.queries.slice(0, 3).map((q) =>
        searchGoogleBooks({
          query: q,
          orderBy: "relevance",
          printType: "books",
          maxResults: 8,
          includeRaw: true,
        })
      )
    );

    const seenIds = new Set();
    const rawBooks = [];
    const normalizedBooks = [];

    for (const outcome of settled) {
      if (outcome.status !== "fulfilled") continue;
      for (const item of outcome.value.rawItems || []) {
        if (item?.id && !seenIds.has(item.id)) {
          seenIds.add(item.id);
          rawBooks.push(item);
        }
      }
      for (const book of outcome.value.books || []) {
        if (!normalizedBooks.some((b) => b.id === book.id)) {
          normalizedBooks.push(book);
        }
      }
    }

    return res.status(200).json({
      userQuery: vibe.queries[0] || queryCheck.value,
      curatorNote: vibe.curatorNote,
      queries: vibe.queries,
      // Legacy UI expects raw Google Books items in `books`
      books: rawBooks,
      normalizedBooks,
    });
  } catch (error) {
    console.error("[AI] Search Results Error:", error);
    return res
      .status(503)
      .json({ books: [], message: "Failed to fetch search results" });
  }
}
