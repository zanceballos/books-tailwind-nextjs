import type { NextApiRequest, NextApiResponse } from "next";
import {
  generateBookInsights,
  getSharedBookInsights,
  hasAnyAiKey,
} from "../../../lib/ai";
import {
  enforceApiRateLimit,
  isValidBookId,
  requireJsonBody,
  sanitizeStringArray,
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

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  // Zero-token shared cache lookup (never triggers an LLM call)
  if (req.method === "GET") {
    const rawId = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id;
    if (!isValidBookId(rawId)) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(400).json({ insights: null, message: "Invalid book ID" });
    }

    const cached = await getSharedBookInsights({ id: rawId.trim() });
    if (cached) {
      res.setHeader(
        "Cache-Control",
        "public, s-maxage=3600, stale-while-revalidate=86400"
      );
      return res.status(200).json({ insights: cached });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ insights: null });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    res.setHeader("Cache-Control", "no-store");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const body = requireJsonBody(req, res);
  if (!body) return;

  const titleCheck = validateAiPrompt(body.title, "book title", 180);
  if (!titleCheck.ok) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(400).json({ message: titleCheck.message });
  }

  const bookId = isValidBookId(body.id) ? body.id.trim() : undefined;
  const authors = sanitizeStringArray(body.authors, 4, 80);
  const categories = sanitizeStringArray(body.categories, 4, 60);
  const description =
    typeof body.description === "string"
      ? stripControlChars(body.description).slice(0, 1000)
      : "";

  // Serve from global server / Firestore cache with 0 AI tokens and without burning quota
  const cached = await getSharedBookInsights({
    id: bookId,
    title: titleCheck.value,
    authors,
  });
  if (cached) {
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=3600, stale-while-revalidate=86400"
    );
    return res.status(200).json(cached);
  }

  if (!hasAnyAiKey()) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).json({
      message: "Jawa Insights are currently unavailable.",
    });
  }

  const allowed = await enforceApiRateLimit(req, res, "book-insights");
  if (!allowed) return;

  try {
    const insights = await generateBookInsights({
      id: bookId,
      title: titleCheck.value,
      authors,
      categories,
      description,
    });

    return res.status(200).json(insights);
  } catch (error) {
    console.error("[AI] Error in /api/ai/book-insights:", error);
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).json({
      message: "Jawa Insights are temporarily unavailable. Please try again shortly.",
    });
  }
}
