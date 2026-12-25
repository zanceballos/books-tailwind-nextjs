import { generateAIJson, hasAnyAiKey } from "../../../lib/ai";
import { sanitizeBookHtml } from "../../../lib/googleBooks";
import {
  enforceApiRateLimit,
  isValidBookId,
  requireJsonBody,
  stripControlChars,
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

  const titleCheck = validateAiPrompt(body.title, "book title", 180);
  if (!titleCheck.ok) {
    return res.status(400).json({ message: titleCheck.message });
  }

  if (!hasAnyAiKey()) {
    return res.status(503).json({
      message: "AI book analysis is currently unavailable.",
    });
  }

  const allowed = await enforceApiRateLimit(req, res, "book-insights");
  if (!allowed) return;

  const bookId = isValidBookId(body.id) ? body.id.trim() : undefined;
  const author =
    typeof body.author === "string"
      ? stripControlChars(body.author).slice(0, 100) || "Unknown Author"
      : "Unknown Author";
  const pageCount =
    typeof body.page_count === "number" && Number.isFinite(body.page_count)
      ? Math.max(1, Math.min(10000, Math.round(body.page_count)))
      : "unknown";

  const safeDescription =
    sanitizeBookHtml(
      typeof body.description === "string" ? body.description.slice(0, 1000) : ""
    ).slice(0, 300) || "No description available.";

  const cacheKey = bookId
    ? `legacy-analyze:id:${bookId}`
    : `legacy-analyze:${titleCheck.value.toLowerCase()}|${author.toLowerCase()}`;

  try {
    const prompt = `Book: "${titleCheck.value}" by ${author} (${pageCount} pages).
Synopsis: "${safeDescription}"
Return ONLY JSON with keys:
- "summary": concise 80-word spoiler-free teaser
- "vibe": { "emojis": [3 emojis], "tags": [3 mood adjectives] }
- "why_read": [3 short bullet strings]
- "safety": short content guidance string
- "songs": [5 objects with "song_title", "artist", "reason"]
- "estimate_read": { "difficulty": "Easy"|"Medium"|"Hard", "target_audience": string, "time_to_finish": integer hours }`;

    const { data } = await generateAIJson({
      systemPrompt:
        "You are a concise literary assistant. Output strictly valid JSON only.",
      userPrompt: prompt,
      maxTokens: 480,
      temperature: 0.45,
      cacheKey,
      cacheTtlSeconds: 60 * 60 * 24,
    });

    return res.status(200).json(data);
  } catch (error) {
    console.error("[AI] Book Analyze Error:", error);
    return res.status(503).json({ message: "Failed to analyze book" });
  }
}
