import type { NextApiRequest, NextApiResponse } from "next";
import {
  hasAnyAiKey,
  searchBooksByVibe,
  vibeToBookQueries,
} from "../../../lib/ai";
import {
  enforceApiRateLimit,
  requireJsonBody,
  sanitizeLangRestrict,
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
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.setHeader("Cache-Control", "no-store");
    return res.status(405).json({ message: "Method not allowed" });
  }

  const body = requireJsonBody(req, res);
  if (!body) return;

  const promptCheck = validateAiPrompt(body.prompt, "reader mood");
  if (!promptCheck.ok) {
    res.setHeader("Cache-Control", "no-store");
    return res
      .status(400)
      .json({ books: [], queries: [], message: promptCheck.message });
  }

  const verify = body.verify !== false;
  const langRestrict = sanitizeLangRestrict(body.langRestrict) ?? "en";

  if (!hasAnyAiKey()) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).json({
      books: [],
      queries: [],
      message: "Jawa AI search is currently unavailable.",
    });
  }

  const allowed = await enforceApiRateLimit(req, res, "vibe-search");
  if (!allowed) return;

  try {
    if (!verify) {
      const vibe = await vibeToBookQueries(promptCheck.value);
      return res.status(200).json({ ...vibe, books: [] });
    }

    const result = await searchBooksByVibe(promptCheck.value, {
      langRestrict,
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("[AI] Error in /api/ai/vibe-search:", error);
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).json({
      books: [],
      queries: [],
      message: "Jawa AI mood search is temporarily unavailable. Please try again shortly.",
    });
  }
}
