import type { NextApiRequest, NextApiResponse } from "next";
import { generateAIJson, hasAnyAiKey, type AiProvider } from "../../../lib/ai";
import {
  computeProgressBucket,
  readAiCache,
  resolveAiCacheTarget,
  writeAiCache,
  type CompanionCacheMode,
  type ProgressBucket,
  type SuggestedShelf,
} from "../../../lib/aiCache";
import { sanitizeBookHtml } from "../../../lib/googleBooks";
import { buildDeterministicMatchExplanation } from "../../../lib/recommendations";
import {
  checkRateLimit,
  isValidBookId,
  JAWA_RATE_LIMIT_MESSAGE,
  requireJsonBody,
  sanitizeStringArray,
  stripControlChars,
  validateAiPrompt,
  verifyFirebaseBearerToken,
} from "../../../lib/rateLimit";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "32kb",
    },
  },
};

export type CompanionMode = CompanionCacheMode;
export type { ProgressBucket, SuggestedShelf };

export interface CompanionResponse {
  mode: CompanionMode;
  text: string;
  badge?: string;
  tags?: string[];
  suggestedShelves?: SuggestedShelf[];
  shelfHash?: string;
  progressBucket?: ProgressBucket;
  progressPercent?: number;
  pagesRead?: number;
  cacheKey?: string;
  cached: boolean;
  cacheSource?: "memory" | "firestore" | "none";
  fallback: boolean;
  provider?: AiProvider;
  model?: string;
  code?: string;
  message?: string;
  retryAfter?: number;
  reason?: "burst" | "daily";
}

interface CompactBookSeed {
  id?: string;
  title: string;
  authors: string[];
  categories: string[];
}

const VALID_MODES = new Set<CompanionMode>(["recap", "match", "vibe"]);
const MAX_RECAP_WORDS = 45;
const MAX_MATCH_WORDS = 26;
const MAX_VIBE_WORDS = 58;
const MAX_DESCRIPTION_CHARS = 400;

function isCompanionMode(raw: unknown): raw is CompanionMode {
  return typeof raw === "string" && VALID_MODES.has(raw as CompanionMode);
}

function readBearerToken(req: NextApiRequest): string | null {
  const raw = req.headers?.authorization;
  const header = Array.isArray(raw) ? raw[0] : raw;
  if (typeof header !== "string" || !header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token && token.length >= 40 && token.length <= 4096 ? token : null;
}

function capWords(raw: string, maxWords: number): string {
  const cleaned = stripControlChars(raw);
  if (!cleaned) return "";
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  const sliced = words.slice(0, maxWords).join(" ").replace(/[,;:\s]+$/, "");
  return /[.!?…]$/.test(sliced) ? sliced : `${sliced}…`;
}

function capSentences(raw: string, maxSentences: number): string {
  const cleaned = stripControlChars(raw);
  if (!cleaned) return "";
  const matches = cleaned.match(/[^.!?]+(?:[.!?]+|$)/g);
  if (!matches || matches.length === 0) return cleaned.slice(0, 280).trim();
  const joined = matches
    .slice(0, maxSentences)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(" ");
  return joined.slice(0, 420).trim();
}

function capTwoWordBadge(raw: unknown, fallbackBadge: string): string {
  if (typeof raw !== "string") return fallbackBadge;
  const cleaned = stripControlChars(raw)
    .replace(/[^A-Za-z0-9\s'-]/g, "")
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean).slice(0, 2);
  if (words.length === 0) return fallbackBadge;
  return words.join(" ").slice(0, 28);
}

function normalizeTags(raw: unknown): string[] {
  const cleaned = sanitizeStringArray(raw, 5, 32).map((tag) =>
    tag.replace(/^#+/, "").trim()
  );
  return Array.from(new Set(cleaned.filter(Boolean))).slice(0, 5);
}

function normalizeSuggestedShelves(raw: unknown): SuggestedShelf[] {
  if (!Array.isArray(raw)) return [];
  const result: SuggestedShelf[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as { name?: unknown; description?: unknown };
    const name =
      typeof obj.name === "string"
        ? stripControlChars(obj.name).slice(0, 52)
        : "";
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const description =
      typeof obj.description === "string"
        ? capWords(obj.description, 16).slice(0, 120)
        : `Curated books matching your ${name.toLowerCase()} reading gap.`;
    result.push({ name, description });
    if (result.length >= 2) break;
  }
  return result;
}

function sanitizeBookSeeds(raw: unknown, maxItems: number): CompactBookSeed[] {
  if (!Array.isArray(raw)) return [];
  const out: CompactBookSeed[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as {
      id?: unknown;
      title?: unknown;
      authors?: unknown;
      categories?: unknown;
    };
    const title =
      typeof obj.title === "string"
        ? stripControlChars(obj.title).slice(0, 120)
        : "";
    if (!title) continue;
    out.push({
      id: isValidBookId(obj.id) ? obj.id.trim() : undefined,
      title,
      authors: sanitizeStringArray(obj.authors, 2, 60),
      categories: sanitizeStringArray(obj.categories, 2, 48),
    });
    if (out.length >= maxItems) break;
  }
  return out;
}

function extractTasteIds(
  body: Record<string, unknown>,
  tasteBooks: CompactBookSeed[]
): string[] {
  const fromBooks = tasteBooks
    .map((b) => b.id || "")
    .filter((id) => Boolean(id) && isValidBookId(id));
  if (fromBooks.length > 0) return Array.from(new Set(fromBooks)).slice(0, 3);

  const direct = sanitizeStringArray(body.tasteIds, 3, 64);
  if (direct.length > 0) return direct;

  const combined = [
    ...sanitizeStringArray(body.favouriteIds, 3, 64),
    ...sanitizeStringArray(body.finishedIds, 3, 64),
  ];
  return Array.from(new Set(combined)).slice(0, 3);
}

function parseNonNegativeInt(raw: unknown): number | null {
  const num =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && raw.trim()
      ? Number.parseFloat(raw)
      : NaN;
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.floor(num);
}

function clampProgressPercent(
  rawPercent: unknown,
  rawPagesRead: unknown,
  rawTotalPages: unknown
): number {
  const parsedPages =
    typeof rawPagesRead === "number"
      ? rawPagesRead
      : typeof rawPagesRead === "string" && rawPagesRead.trim()
      ? Number.parseFloat(rawPagesRead)
      : NaN;
  const parsedTotal =
    typeof rawTotalPages === "number"
      ? rawTotalPages
      : typeof rawTotalPages === "string" && rawTotalPages.trim()
      ? Number.parseFloat(rawTotalPages)
      : NaN;

  let pct: number | null = null;
  if (
    Number.isFinite(parsedPages) &&
    Number.isFinite(parsedTotal) &&
    parsedTotal > 0
  ) {
    pct = (parsedPages / parsedTotal) * 100;
  } else if (typeof rawPercent === "number" && Number.isFinite(rawPercent)) {
    pct = rawPercent;
  } else if (typeof rawPercent === "string" && rawPercent.trim()) {
    const parsed = Number.parseFloat(rawPercent);
    if (Number.isFinite(parsed)) pct = parsed;
  }

  if (pct === null || !Number.isFinite(pct) || pct <= 0) return 0;
  if (pct >= 100) return 100;
  return Math.round(pct);
}

function buildDeterministicVibeFallback(
  shelfBooks: CompactBookSeed[],
  title: string,
  categories: string[]
): { text: string; tags: string[]; suggestedShelves: SuggestedShelf[] } {
  const catCounts = new Map<string, number>();
  for (const book of shelfBooks) {
    for (const c of book.categories) {
      const clean = c.trim();
      if (!clean) continue;
      catCounts.set(clean, (catCounts.get(clean) ?? 0) + 1);
    }
  }
  const topCats = Array.from(catCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name)
    .slice(0, 3);

  if (topCats.length === 0 && categories.length > 0) {
    topCats.push(...categories.slice(0, 2));
  }

  const normalizedTop = topCats.join(" ").toLowerCase();
  const hasSciFiOrFantasy =
    normalizedTop.includes("fantasy") ||
    normalizedTop.includes("science fiction") ||
    normalizedTop.includes("sci-fi");
  const hasNonFiction =
    normalizedTop.includes("nonfiction") ||
    normalizedTop.includes("history") ||
    normalizedTop.includes("biography") ||
    normalizedTop.includes("essay");

  const suggestedShelves: SuggestedShelf[] = [];
  if (!hasNonFiction) {
    suggestedShelves.push({
      name: "Sharp Non-Fiction",
      description: "Curated essays, history, or memoirs to balance your fiction.",
    });
  }
  if (!hasSciFiOrFantasy) {
    suggestedShelves.push({
      name: "Speculative Escapes",
      description: "Immersive fantasy or thoughtful sci-fi for a tonal change.",
    });
  }
  if (suggestedShelves.length < 2) {
    suggestedShelves.push({
      name: "Short Weekend Reads",
      description: "Tight novellas and standalone picks under 220 pages.",
    });
  }

  const count = shelfBooks.length;
  const text =
    count > 0 && topCats.length > 0
      ? capWords(
          `Your ${count}-book shelf leans strongly toward ${topCats
            .slice(0, 2)
            .join(" and ")}. Adding a contrasting pick can keep your reading rhythm fresh.`,
          MAX_VIBE_WORDS
        )
      : title
      ? capWords(
          `"${title}" brings a focused tone to your shelf. Consider pairing it with a shorter contrasting genre for variety.`,
          MAX_VIBE_WORDS
        )
      : capWords(
          "Your shelf is still taking shape with eclectic potential. Try pairing a favourite genre with one fresh perspective.",
          MAX_VIBE_WORDS
        );

  const tags =
    topCats.length > 0
      ? topCats.map((c) => c.toLowerCase()).slice(0, 4)
      : ["eclectic", "curious", "building"];

  return {
    text,
    tags,
    suggestedShelves: suggestedShelves.slice(0, 2),
  };
}

function buildDeterministicFallback(params: {
  mode: CompanionMode;
  title: string;
  authors: string[];
  categories: string[];
  description: string;
  progressBucket: ProgressBucket;
  progressPercent: number;
  pagesRead: number;
  totalPages: number | null;
  tasteBooks: CompactBookSeed[];
  shelfBooks: CompactBookSeed[];
}): {
  text: string;
  badge?: string;
  tags: string[];
  suggestedShelves?: SuggestedShelf[];
} {
  const {
    mode,
    title,
    authors,
    categories,
    description,
    progressBucket,
    progressPercent,
    pagesRead,
    totalPages,
    tasteBooks,
    shelfBooks,
  } = params;
  const authorLabel = authors[0] ? ` by ${authors[0]}` : "";
  const genreLabel = categories[0] || "this story";
  const snippet = description
    ? capWords(capSentences(description, 1), 24)
    : "";

  if (mode === "recap") {
    if (progressPercent >= 100) {
      return {
        text: capWords(
          `You've reached the finish line of "${title}"${authorLabel}. Take a quiet beat to sit with how its themes and characters landed.`,
          MAX_RECAP_WORDS
        ),
        tags: [],
      };
    }
    if (pagesRead === 0 && progressPercent === 0) {
      const base = snippet
        ? `Just opening "${title}"${authorLabel}. ${snippet}`
        : `Just opening "${title}"${authorLabel}. Meet the premise, central voice, and world before the main turn begins—zero spoilers ahead.`;
      return { text: capWords(base, MAX_RECAP_WORDS), tags: [] };
    }
    const positionLabel =
      pagesRead > 0 && totalPages
        ? `page ${pagesRead} of ${totalPages} (${progressPercent}%)`
        : pagesRead > 0
        ? `page ${pagesRead}`
        : `around ${progressPercent || progressBucket}%`;
    const base = snippet
      ? `You're on ${positionLabel} in "${title}"${authorLabel}. ${snippet} Check your last bookmark before diving back in.`
      : `You're on ${positionLabel} in "${title}"${authorLabel}. The setup is underway in ${genreLabel}—revisit your last chapter cue for a spoiler-free reentry.`;
    return { text: capWords(base, MAX_RECAP_WORDS), tags: [] };
  }

  if (mode === "match") {
    const det = buildDeterministicMatchExplanation(
      { title, authors, categories },
      tasteBooks
    );
    return {
      text: capWords(capSentences(det.text, 1), MAX_MATCH_WORDS),
      badge: det.badge,
      tags: [],
    };
  }

  return buildDeterministicVibeFallback(shelfBooks, title, categories);
}

function buildPrompts(params: {
  mode: CompanionMode;
  title: string;
  authors: string[];
  categories: string[];
  description: string;
  progressBucket: ProgressBucket;
  progressPercent: number;
  pagesRead: number;
  totalPages: number | null;
  tasteBooks: CompactBookSeed[];
  shelfBooks: CompactBookSeed[];
  mood: string;
}): { systemPrompt: string; userPrompt: string; maxTokens: number } {
  const {
    mode,
    title,
    authors,
    categories,
    description,
    progressBucket,
    progressPercent,
    pagesRead,
    totalPages,
    tasteBooks,
    shelfBooks,
    mood,
  } = params;

  const bookLines = [
    title ? `Title: ${title}` : null,
    authors.length ? `Author: ${authors.join(", ")}` : null,
    categories.length ? `Categories: ${categories.join(", ")}` : null,
    description ? `Synopsis: ${description}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  if (mode === "recap") {
    const positionLine =
      pagesRead > 0 && totalPages
        ? `The reader is on page ${pagesRead} of ${totalPages} (${progressPercent}% through the book; spoiler boundary bucket: ${progressBucket}%).`
        : pagesRead > 0
        ? `The reader is on page ${pagesRead} (total pages unknown; spoiler boundary bucket: ${progressBucket}%).`
        : `The reader is at ${progressPercent}% progress (spoiler boundary bucket: ${progressBucket}%).`;

    return {
      systemPrompt: [
        'You are Jawa, Bookify\'s spoiler-free reading companion writing a crisp "Previously On…" catch-up.',
        positionLine,
        "STRICT RULES:",
        '- Return ONLY valid JSON: {"text": "..."}.',
        `- Maximum ${MAX_RECAP_WORDS} words.`,
        "- Write a spoiler-safe reminder strictly framed for a reader at that point in the book.",
        "- NEVER reveal endings, twists, betrayals, or events past this progress milestone.",
        "- If you are unsure what happens by this point or only have limited metadata, say so gracefully rather than inventing plot twists or character details.",
        "- Only describe it as just starting if both pagesRead and progressPercent are 0.",
        "- Warm, editorial, concise tone. No quotes around the whole response.",
      ].join("\n"),
      userPrompt: `${bookLines}\npagesRead: ${pagesRead}${
        totalPages ? ` / ${totalPages}` : ""
      }\nprogressPercent: ${progressPercent}% (milestone bucket: ${progressBucket}%)`,
      maxTokens: 180,
    };
  }

  if (mode === "match") {
    const tasteLines =
      tasteBooks.length > 0
        ? tasteBooks
            .map(
              (b, idx) =>
                `${idx + 1}. ${b.title}${
                  b.authors[0] ? ` by ${b.authors[0]}` : ""
                }${b.categories[0] ? ` [${b.categories[0]}]` : ""}`
            )
            .join("\n")
        : "No favourite or finished books provided yet.";

    return {
      systemPrompt: [
        "You are Jawa, Bookify's concise reading companion.",
        "Explain why this target book matches the reader's taste in 1 crisp sentence + a 2-word mood badge.",
        'STRICT RULES: Return ONLY valid JSON: {"text": "...", "badge": "Two Words"}.',
        `- Total response ("text" + "badge") MUST stay under 30 words ("text" max ${MAX_MATCH_WORDS} words, 1 sentence).`,
        '- "badge" must be EXACTLY 2 evocative words (e.g. "Moody Gothic", "Warm Wit", "Slow Burn").',
        "- Spoiler-free. If unsure, stay grounded in genre/author/tone metadata.",
      ].join("\n"),
      userPrompt: `Target book:\n${bookLines}\n\nReader's top favourites/finished:\n${tasteLines}${
        mood ? `\nReader note: ${mood}` : ""
      }`,
      maxTokens: 150,
    };
  }

  const shelfLines =
    shelfBooks.length > 0
      ? shelfBooks
          .slice(0, 24)
          .map(
            (b) =>
              `- ${b.title}${b.authors[0] ? ` (${b.authors[0]})` : ""}${
                b.categories[0] ? ` [${b.categories[0]}]` : ""
              }`
          )
          .join("\n")
      : bookLines || "Empty shelf.";

  return {
    systemPrompt: [
      "You are Jawa, Bookify's editorial reading companion running a Shelf Vibe Check & Gap Analysis.",
      "Analyze ONLY the book titles, authors, and categories provided (no fabricated plot details).",
      "Return ONLY valid JSON:",
      '{"text": "...", "tags": ["tag1", "tag2", "tag3"], "suggestedShelves": [{"name": "Shelf Name", "description": "Short 1-line pitch"}]}',
      "STRICT RULES:",
      `- "text": EXACTLY 2 concise sentences, max ${MAX_VIBE_WORDS} words total. Sentence 1 describes their reading taste; Sentence 2 points out one refreshing gap.`,
      '- "tags": 3 to 4 short lowercase mood tags (1-2 words each).',
      '- "suggestedShelves": 1 to 2 distinct custom shelf names (2-4 words) that fill the gap, each with a concise <=14 word description.',
    ].join("\n"),
    userPrompt: `Reader's shelf (${shelfBooks.length} books):\n${shelfLines}`,
    maxTokens: 280,
  };
}

function setSuccessCacheControl(
  res: NextApiResponse,
  userScoped: boolean,
  isCacheHit: boolean
): void {
  if (userScoped) {
    res.setHeader("Cache-Control", "private, max-age=300");
    return;
  }
  res.setHeader(
    "Cache-Control",
    isCacheHit
      ? "public, s-maxage=3600, stale-while-revalidate=86400"
      : "public, s-maxage=1800, stale-while-revalidate=86400"
  );
}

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

  if (!isCompanionMode(body.mode)) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(400).json({
      message: 'Invalid mode. Expected "recap", "match", or "vibe".',
    });
  }
  const mode = body.mode;

  const cacheOnly = body.cacheOnly === true;
  const forceRefresh = body.forceRefresh === true;
  const shelfHash =
    typeof body.shelfHash === "string"
      ? body.shelfHash.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32)
      : undefined;

  let title = "";
  if (mode !== "vibe" || typeof body.title === "string") {
    const titleCheck = validateAiPrompt(
      mode === "vibe" && !body.title ? "My Shelf" : body.title,
      "book title",
      180
    );
    if (!titleCheck.ok) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(400).json({ message: titleCheck.message });
    }
    title = titleCheck.value;
  } else {
    title = "My Shelf";
  }

  const rawVolumeId = body.volumeId ?? body.bookId ?? body.id;
  const volumeId = isValidBookId(rawVolumeId) ? rawVolumeId.trim() : undefined;
  const authors = sanitizeStringArray(body.authors, 4, 80);
  const categories = sanitizeStringArray(body.categories, 3, 60);
  const description =
    typeof body.description === "string"
      ? stripControlChars(sanitizeBookHtml(body.description)).slice(
          0,
          MAX_DESCRIPTION_CHARS
        )
      : "";
  const rawMood =
    typeof body.mood === "string"
      ? body.mood
      : typeof body.prompt === "string"
      ? body.prompt
      : "";
  const mood = stripControlChars(rawMood).slice(0, 240);

  const tasteBooks = sanitizeBookSeeds(body.tasteBooks, 3);
  const tasteIds = extractTasteIds(body, tasteBooks);
  const shelfBooks = sanitizeBookSeeds(body.shelfBooks, 30);

  const pagesRead = parseNonNegativeInt(body.pagesRead) ?? 0;
  const parsedTotal = parseNonNegativeInt(body.totalPages);
  const totalPages = parsedTotal && parsedTotal > 0 ? parsedTotal : null;

  // Rounds pagesRead/totalPages (or progressPercent) DOWN to nearest 25%: 0, 25, 50, 75, 100
  const progressBucket = computeProgressBucket(
    body.progressPercent,
    pagesRead,
    totalPages
  );
  const progressPercent = clampProgressPercent(
    body.progressPercent,
    pagesRead,
    totalPages
  );

  const bearerToken = readBearerToken(req);
  const verifiedUid =
    mode === "vibe" && bearerToken
      ? await verifyFirebaseBearerToken(req)
      : null;

  const cacheTarget = resolveAiCacheTarget({
    mode,
    volumeId,
    title,
    authors,
    progressBucket: mode === "recap" ? progressBucket : undefined,
    tasteIds,
    uid: verifiedUid,
    mood: mode === "vibe" ? shelfHash || mood : mood,
  });

  // 1. Check shared cache layer (in-memory LRU -> Firestore REST if configured)
  if (!forceRefresh) {
    const cacheHit = await readAiCache(cacheTarget, { bearerToken });
    const shelfStillFresh =
      mode !== "vibe" ||
      !shelfHash ||
      !cacheHit?.entry.shelfHash ||
      cacheHit.entry.shelfHash === shelfHash;

    if (cacheHit && shelfStillFresh) {
      setSuccessCacheControl(res, cacheTarget.userScoped, true);
      const payload: CompanionResponse = {
        mode,
        text: cacheHit.entry.text,
        ...(mode === "match" && cacheHit.entry.badge
          ? { badge: cacheHit.entry.badge }
          : {}),
        ...(mode === "vibe"
          ? {
              tags: cacheHit.entry.tags,
              suggestedShelves: cacheHit.entry.suggestedShelves ?? [],
              shelfHash: cacheHit.entry.shelfHash ?? shelfHash,
            }
          : {}),
        ...(mode === "recap"
          ? { progressBucket, progressPercent, pagesRead }
          : {}),
        cacheKey: cacheTarget.key,
        cached: true,
        cacheSource: cacheHit.source,
        fallback: false,
        provider: cacheHit.entry.provider,
        model: cacheHit.entry.model,
      };
      return res.status(200).json(payload);
    }
  }

  // Zero-token cache-only probe (never invokes LLM or burns rate-limit quota)
  if (cacheOnly) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      mode,
      text: "",
      cacheKey: cacheTarget.key,
      cached: false,
      cacheSource: "none",
      fallback: false,
    } satisfies CompanionResponse);
  }

  const fallback = buildDeterministicFallback({
    mode,
    title,
    authors,
    categories,
    description,
    progressBucket,
    progressPercent,
    pagesRead,
    totalPages,
    tasteBooks,
    shelfBooks,
  });

  // 2. Enforce rate limit (returns 429 with deterministic fallback & no-store)
  const rateLimit = await checkRateLimit(req, "companion");
  res.setHeader("X-RateLimit-Limit", String(rateLimit.limit));
  res.setHeader("X-RateLimit-Remaining", String(rateLimit.remaining));
  res.setHeader("X-RateLimit-Reset", String(rateLimit.resetAtUnix));

  if (!rateLimit.allowed) {
    res.setHeader("Retry-After", String(rateLimit.retryAfterSeconds));
    res.setHeader("Cache-Control", "no-store");
    const message =
      rateLimit.reason === "daily"
        ? "Uttini! You've reached today's Sandcrawler AI limit. Here's a quick fallback note."
        : JAWA_RATE_LIMIT_MESSAGE;

    const payload: CompanionResponse = {
      mode,
      text: fallback.text,
      ...(mode === "match" && fallback.badge ? { badge: fallback.badge } : {}),
      ...(mode === "vibe"
        ? {
            tags: fallback.tags,
            suggestedShelves: fallback.suggestedShelves ?? [],
            shelfHash,
          }
        : {}),
      ...(mode === "recap"
        ? { progressBucket, progressPercent, pagesRead }
        : {}),
      cacheKey: cacheTarget.key,
      cached: false,
      cacheSource: "none",
      fallback: true,
      code: "RATE_LIMITED",
      reason: rateLimit.reason,
      retryAfter: rateLimit.retryAfterSeconds,
      message,
    };
    return res.status(429).json(payload);
  }

  // 3. Gracefully fall back if no AI provider keys are configured
  if (!hasAnyAiKey()) {
    res.setHeader("Cache-Control", "no-store");
    const payload: CompanionResponse = {
      mode,
      text: fallback.text,
      ...(mode === "match" && fallback.badge ? { badge: fallback.badge } : {}),
      ...(mode === "vibe"
        ? {
            tags: fallback.tags,
            suggestedShelves: fallback.suggestedShelves ?? [],
            shelfHash,
          }
        : {}),
      ...(mode === "recap"
        ? { progressBucket, progressPercent, pagesRead }
        : {}),
      cacheKey: cacheTarget.key,
      cached: false,
      cacheSource: "none",
      fallback: true,
      code: "UPSTREAM_UNAVAILABLE",
      message: "Jawa is resting right now — here's a quick fallback note.",
    };
    return res.status(503).json(payload);
  }

  // 4. Generate via existing Groq -> OpenRouter -> Cloudflare cascade
  try {
    const { systemPrompt, userPrompt, maxTokens } = buildPrompts({
      mode,
      title,
      authors,
      categories,
      description,
      progressBucket,
      progressPercent,
      pagesRead,
      totalPages,
      tasteBooks,
      shelfBooks,
      mood,
    });

    const aiResult = await generateAIJson<{
      text?: unknown;
      badge?: unknown;
      tags?: unknown;
      suggestedShelves?: unknown;
    }>({
      systemPrompt,
      userPrompt,
      maxTokens,
      temperature: 0.4,
      validate: (val) => {
        if (!val || typeof val !== "object" || Array.isArray(val)) return false;
        const obj = val as Record<string, unknown>;
        return typeof obj.text === "string" && obj.text.trim().length > 0;
      },
    });

    const rawText =
      typeof aiResult.data.text === "string" ? aiResult.data.text : "";
    const text =
      mode === "recap"
        ? capWords(rawText, MAX_RECAP_WORDS)
        : mode === "match"
        ? capWords(capSentences(rawText, 1), MAX_MATCH_WORDS)
        : capWords(capSentences(rawText, 2), MAX_VIBE_WORDS);

    const safeText = text || fallback.text;
    const badge =
      mode === "match"
        ? capTwoWordBadge(aiResult.data.badge, fallback.badge || "Smart Match")
        : undefined;
    const normalizedTags = mode === "vibe" ? normalizeTags(aiResult.data.tags) : [];
    const tags =
      mode === "vibe"
        ? normalizedTags.length > 0
          ? normalizedTags
          : fallback.tags
        : [];
    const normalizedShelves =
      mode === "vibe"
        ? normalizeSuggestedShelves(aiResult.data.suggestedShelves)
        : [];
    const suggestedShelves =
      mode === "vibe"
        ? normalizedShelves.length > 0
          ? normalizedShelves
          : fallback.suggestedShelves ?? []
        : undefined;

    await writeAiCache(
      cacheTarget,
      {
        mode,
        text: safeText,
        tags,
        ...(badge ? { badge } : {}),
        ...(suggestedShelves && suggestedShelves.length > 0
          ? { suggestedShelves }
          : {}),
        ...(mode === "vibe" && shelfHash ? { shelfHash } : {}),
        progressBucket: mode === "recap" ? progressBucket : undefined,
        provider: aiResult.provider,
        model: aiResult.model,
      },
      { bearerToken }
    );

    setSuccessCacheControl(res, cacheTarget.userScoped, false);
    const payload: CompanionResponse = {
      mode,
      text: safeText,
      ...(badge ? { badge } : {}),
      ...(mode === "vibe" ? { tags, suggestedShelves, shelfHash } : {}),
      ...(mode === "recap"
        ? { progressBucket, progressPercent, pagesRead }
        : {}),
      cacheKey: cacheTarget.key,
      cached: false,
      cacheSource: "none",
      fallback: false,
      provider: aiResult.provider,
      model: aiResult.model,
    };
    return res.status(200).json(payload);
  } catch {
    res.setHeader("Cache-Control", "no-store");
    const payload: CompanionResponse = {
      mode,
      text: fallback.text,
      ...(mode === "match" && fallback.badge ? { badge: fallback.badge } : {}),
      ...(mode === "vibe"
        ? {
            tags: fallback.tags,
            suggestedShelves: fallback.suggestedShelves ?? [],
            shelfHash,
          }
        : {}),
      ...(mode === "recap"
        ? { progressBucket, progressPercent, pagesRead }
        : {}),
      cacheKey: cacheTarget.key,
      cached: false,
      cacheSource: "none",
      fallback: true,
      code: "UPSTREAM_UNAVAILABLE",
      message: "Jawa is resting right now — here's a quick fallback note.",
    };
    return res.status(503).json(payload);
  }
}
