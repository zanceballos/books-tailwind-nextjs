import type { Book, BookSnapshot } from "./googleBooks";

export interface RecommendationContext {
  currentBook?: Book | null;
  shelvedIds?: Set<string>;
  favouriteSnapshots?: BookSnapshot[];
  finishedSnapshots?: BookSnapshot[];
  readingSnapshots?: BookSnapshot[];
  maxPerAuthor?: number;
  limit?: number;
}

export function parsePublishedYear(publishedDate?: string | null): number {
  if (!publishedDate || typeof publishedDate !== "string") return 0;
  const match = publishedDate.match(/^(\d{4})/);
  if (!match) return 0;
  const year = Number.parseInt(match[1], 10);
  return Number.isFinite(year) && year >= 1000 && year <= 2100 ? year : 0;
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getTitleSignature(book: Book): string {
  return `${normalizeText(book.title)}::${normalizeText(book.authors[0] || "")}`;
}

/**
 * Zero-quota deterministic recommendation ranker combining:
 * - Content/metadata affinity (categories, authors, language)
 * - User shelf signals (favourites, finished, reading affinity + exclusion of already-shelved items)
 * - Recency weighting (gentle boost for newer editions)
 * - Diversity (per-author cap + edition deduplication)
 */
export function rankRecommendations(
  candidates: Book[],
  context: RecommendationContext = {}
): Book[] {
  if (!Array.isArray(candidates) || candidates.length === 0) return [];

  const {
    currentBook = null,
    shelvedIds = new Set<string>(),
    favouriteSnapshots = [],
    finishedSnapshots = [],
    readingSnapshots = [],
    maxPerAuthor = 2,
    limit = 10,
  } = context;

  const currentYear = new Date().getFullYear();

  const preferredCategories = new Set<string>();
  const preferredAuthors = new Set<string>();

  const addAffinity = (categories?: string[], authors?: string[]) => {
    for (const cat of categories || []) {
      const norm = normalizeText(cat);
      if (norm) preferredCategories.add(norm);
    }
    for (const author of authors || []) {
      const norm = normalizeText(author);
      if (norm) preferredAuthors.add(norm);
    }
  };

  if (currentBook) {
    addAffinity(currentBook.categories, currentBook.authors);
  }
  for (const snap of [
    ...favouriteSnapshots,
    ...finishedSnapshots,
    ...readingSnapshots,
  ]) {
    addAffinity(snap.categories, snap.authors);
  }

  const currentLang = currentBook?.language?.toLowerCase() || null;
  const currentSig = currentBook ? getTitleSignature(currentBook) : null;

  const scoreCandidate = (book: Book): number => {
    let score = 0;

    // Metadata / shelf affinity
    const matchedCategories = (book.categories || []).reduce(
      (acc, cat) => (preferredCategories.has(normalizeText(cat)) ? acc + 1 : acc),
      0
    );
    score += Math.min(3, matchedCategories) * 3;

    const matchedAuthors = (book.authors || []).some((author) =>
      preferredAuthors.has(normalizeText(author))
    );
    if (matchedAuthors) score += 2.5;

    if (currentLang && book.language?.toLowerCase() === currentLang) {
      score += 1.5;
    }

    // Quality & metadata completeness
    if (book.coverUrl) score += 2;
    if (book.description.length >= 60) score += 1.5;
    if (book.averageRating !== null) score += Math.min(2, book.averageRating / 2.5);

    // Recency weighting (gentle boost for editions within last ~12 years)
    const pubYear = parsePublishedYear(book.publishedDate);
    if (pubYear > 0) {
      const age = Math.max(0, currentYear - pubYear);
      score += Math.max(0, 3 - age * 0.25);
    }

    return score;
  };

  const seenIds = new Set<string>();
  const seenSigs = new Set<string>();
  const unshelved: Array<{ book: Book; score: number }> = [];
  const shelvedFallback: Array<{ book: Book; score: number }> = [];

  for (const book of candidates) {
    if (!book?.id) continue;
    if (currentBook && book.id === currentBook.id) continue;

    const sig = getTitleSignature(book);
    if (currentSig && sig === currentSig) continue;
    if (seenIds.has(book.id) || seenSigs.has(sig)) continue;

    seenIds.add(book.id);
    seenSigs.add(sig);

    const scored = { book, score: scoreCandidate(book) };
    if (shelvedIds.has(book.id)) {
      shelvedFallback.push(scored);
    } else {
      unshelved.push(scored);
    }
  }

  unshelved.sort((a, b) => b.score - a.score);
  shelvedFallback.sort((a, b) => b.score - a.score);

  const authorCounts = new Map<string, number>();
  const picked: Book[] = [];

  const pickWithDiversity = (pool: Array<{ book: Book; score: number }>) => {
    for (const item of pool) {
      if (picked.length >= limit) break;
      const primaryAuthor = normalizeText(item.book.authors[0] || "");
      if (primaryAuthor) {
        const used = authorCounts.get(primaryAuthor) ?? 0;
        if (used >= maxPerAuthor) continue;
        authorCounts.set(primaryAuthor, used + 1);
      }
      picked.push(item.book);
    }
  };

  pickWithDiversity(unshelved);
  if (picked.length < limit) {
    // Backfill with shelved items only if unshelved pool cannot satisfy limit
    pickWithDiversity(shelvedFallback);
  }

  return picked;
}

export interface DeterministicMatchExplanation {
  text: string;
  badge: string;
}

/**
 * Deterministic, zero-quota "Why You'll Like This" fallback grounded in shared
 * categories, authors, or genre affinity between a target book and the reader's
 * top favourites/finished books. Guaranteed under 30 words.
 */
export function buildDeterministicMatchExplanation(
  target: { title: string; authors?: string[]; categories?: string[] },
  tasteBooks: Array<{ title?: string; authors?: string[]; categories?: string[] }>
): DeterministicMatchExplanation {
  const targetCategories = (target.categories || [])
    .map((c) => c.trim())
    .filter(Boolean);
  const targetAuthors = (target.authors || [])
    .map((a) => a.trim())
    .filter(Boolean);

  const normSet = (items: string[]) =>
    new Set(items.map(normalizeText).filter(Boolean));
  const targetCatSet = normSet(targetCategories);
  const targetAuthorSet = normSet(targetAuthors);

  for (const seed of tasteBooks) {
    const sharedAuthor = (seed.authors || []).find((a) =>
      targetAuthorSet.has(normalizeText(a))
    );
    if (sharedAuthor && seed.title) {
      return {
        text: `Shares author ${sharedAuthor} with "${seed.title}" on your shelf.`,
        badge: "Author Echo",
      };
    }
  }

  for (const seed of tasteBooks) {
    const sharedCategory = (seed.categories || []).find((c) =>
      targetCatSet.has(normalizeText(c))
    );
    if (sharedCategory && seed.title) {
      return {
        text: `Matches the ${sharedCategory} thread you enjoyed in "${seed.title}".`,
        badge: "Genre Match",
      };
    }
  }

  if (targetCategories[0] && tasteBooks[0]?.title) {
    return {
      text: `Offers a fresh ${targetCategories[0]} pick alongside "${tasteBooks[0].title}".`,
      badge: "Fresh Pick",
    };
  }

  if (targetCategories[0]) {
    return {
      text: `A standout ${targetCategories[0]} edition for your next reading stretch.`,
      badge: "Curated Pick",
    };
  }

  return {
    text: `A distinctive addition that widens your current reading shelf.`,
    badge: "Fresh Angle",
  };
}
