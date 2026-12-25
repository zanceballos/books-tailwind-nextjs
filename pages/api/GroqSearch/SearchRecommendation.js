import { generateAIJson, hasAnyAiKey } from "../../../lib/ai";
import { enforceApiRateLimit } from "../../../lib/rateLimit";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "8kb",
    },
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed" });
  }

  if (!hasAnyAiKey()) {
    return res.status(503).json({
      trending_keywords: [],
      message: "AI recommendations are currently unavailable.",
    });
  }

  const allowed = await enforceApiRateLimit(req, res, "vibe-search");
  if (!allowed) return;

  try {
    const prompt = `Generate 8 book discovery search queries (3-5 words each, no filler words like "best", "top", "popular", "free", "books", "about").
Return ONLY JSON: { "trending_keywords": [{ "label": string, "emoji": single emoji, "color": one of "gray"|"red"|"orange"|"yellow"|"green"|"teal"|"blue"|"cyan"|"pink" }] }.`;

    const { data } = await generateAIJson({
      systemPrompt:
        "You are a concise literary assistant. Output strictly valid JSON only.",
      userPrompt: prompt,
      maxTokens: 420,
      temperature: 0.7,
      cacheKey: "legacy-trending-keywords",
      cacheTtlSeconds: 60 * 60 * 4,
    });

    return res.status(200).json(data);
  } catch (error) {
    console.error("[AI] Search Recommendation Error:", error);
    return res.status(503).json({
      trending_keywords: [],
      message: "Failed to fetch recommendations",
    });
  }
}
