import { generateAIJson, hasAnyAiKey } from "../../../lib/ai";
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

  const trimmedQuery = queryCheck.value;

  try {
    const { data: params } = await generateAIJson({
      systemPrompt:
        'Translate reader search intent into Google Books params. Strip filler words ("best", "popular", "top", "books", "about"). Output ONLY JSON: { "q": string, "subject"?: single genre word, "orderBy": "relevance"|"newest", "exactMode"?: boolean }. Use "newest" only if user asks for new/latest/recent.',
      userPrompt: trimmedQuery,
      maxTokens: 200,
      temperature: 0.2,
      cacheKey: `legacy-precise:${trimmedQuery.toLowerCase()}`,
      cacheTtlSeconds: 60 * 60 * 6,
    });

    const orderBy = params?.orderBy === "newest" ? "newest" : "relevance";
    let result = await searchGoogleBooks({
      query: {
        q: typeof params?.q === "string" ? params.q : trimmedQuery,
        subject: typeof params?.subject === "string" ? params.subject : undefined,
      },
      orderBy,
      printType: "books",
      maxResults: 20,
      includeRaw: true,
    });

    if ((result.rawItems || []).length === 0 && orderBy === "newest") {
      result = await searchGoogleBooks({
        query: {
          q: typeof params?.q === "string" ? params.q : trimmedQuery,
          subject:
            typeof params?.subject === "string" ? params.subject : undefined,
        },
        orderBy: "relevance",
        printType: "books",
        maxResults: 20,
        includeRaw: true,
      });
    }

    return res.status(200).json({
      interpretation: params?.q || trimmedQuery,
      books: result.rawItems || [],
      normalizedBooks: result.books,
    });
  } catch (error) {
    console.error("[AI] Precise Search Error:", error);
    return res
      .status(503)
      .json({ books: [], message: "Failed to fetch search results" });
  }
}
