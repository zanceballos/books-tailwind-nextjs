export interface GenreDefinition {
  slug: string;
  label: string;
  heading: string;
  title: string;
  subject: string;
  intro: string;
  metaDescription: string;
  keywords: string[];
}

export const GENRES: GenreDefinition[] = [
  {
    slug: "fantasy",
    label: "Fantasy",
    heading: "Latest Fantasy Books",
    title: "Latest Fantasy Books — JawaShelf",
    subject: "fantasy",
    intro:
      "Step into new realms of myth, magic, and slow-burn worldbuilding. Browse fresh fantasy releases and enduring series verified against live catalog metadata.",
    metaDescription:
      "Browse the latest fantasy books, epic worlds, and magical reads on JawaShelf with spoiler-free summaries, vibes, and quick shelf actions.",
    keywords: ["fantasy", "magic", "epic", "myth", "folklore", "fairy"],
  },
  {
    slug: "sci-fi",
    label: "Sci-Fi",
    heading: "Latest Science Fiction Books",
    title: "Latest Science Fiction Books — JawaShelf",
    subject: "science fiction",
    intro:
      "From speculative futures and space opera to quiet near-future dilemmas, discover science fiction editions worth adding to your reading list.",
    metaDescription:
      "Explore the latest science fiction books, space operas, and speculative fiction on JawaShelf with live metadata and quick shelf saves.",
    keywords: [
      "science fiction",
      "sci-fi",
      "cyberpunk",
      "space opera",
      "dystopian",
      "speculative",
    ],
  },
  {
    slug: "thriller",
    label: "Thriller",
    heading: "Latest Thriller Books",
    title: "Latest Thriller Books — JawaShelf",
    subject: "thriller",
    intro:
      "High-stakes suspense, unreliable narrators, and late-night page-turners. Explore newly published thrillers filtered for clean covers and full edition details.",
    metaDescription:
      "Discover the latest thriller and suspense books on JawaShelf with curated editions, spoiler-free recaps, and reading tracker tools.",
    keywords: ["thriller", "suspense", "espionage", "psychological"],
  },
  {
    slug: "mystery",
    label: "Mystery",
    heading: "Latest Mystery Books",
    title: "Latest Mystery Books — JawaShelf",
    subject: "mystery",
    intro:
      "Follow clever sleuths, locked-room puzzles, and atmospheric whodunits. Find your next mystery read with quick previews and spoiler-free notes.",
    metaDescription:
      "Find the latest mystery, detective, and cozy whodunit books on JawaShelf with verified covers, summaries, and personal bookshelves.",
    keywords: ["mystery", "detective", "whodunit", "crime", "cozy"],
  },
  {
    slug: "romance",
    label: "Romance",
    heading: "Latest Romance Books",
    title: "Latest Romance Books — JawaShelf",
    subject: "romance",
    intro:
      "Slow-burn tension, heartfelt banter, and swoon-worthy escapes across contemporary and historical settings. Browse the latest romance picks on JawaShelf.",
    metaDescription:
      "Browse the latest romance books across contemporary, historical, and fantasy romance on JawaShelf with quick previews and shelf tracking.",
    keywords: ["romance", "love story", "contemporary romance", "romantasy"],
  },
  {
    slug: "non-fiction",
    label: "Non-Fiction",
    heading: "Latest Non-Fiction Books",
    title: "Latest Non-Fiction Books — JawaShelf",
    subject: "nonfiction",
    intro:
      "Sharp reporting, memorable essays, science, and biography that expand how you see the world. Explore recent non-fiction editions ready for your shelf.",
    metaDescription:
      "Explore the latest non-fiction books covering science, biography, culture, and big ideas on JawaShelf with clean summaries and shelves.",
    keywords: [
      "nonfiction",
      "non-fiction",
      "biography",
      "autobiography",
      "memoir",
      "essay",
      "science",
      "journalism",
    ],
  },
  {
    slug: "classics",
    label: "Classics",
    heading: "Latest Classic Books",
    title: "Latest Classic Books — JawaShelf",
    subject: "classics",
    intro:
      "Timeless novels, enduring translations, and fresh collector editions that continue to shape modern storytelling. Rediscover essential literary classics.",
    metaDescription:
      "Browse timeless classic books and new literary editions on JawaShelf with edition details, reading estimates, and personal notes.",
    keywords: ["classics", "classic literature", "literary collections"],
  },
  {
    slug: "self-growth",
    label: "Self-Growth",
    heading: "Latest Self-Growth Books",
    title: "Latest Self-Growth Books — JawaShelf",
    subject: "self-help",
    intro:
      "Practical frameworks for habits, focus, creativity, and calm living. Browse recent self-growth releases and build a thoughtful reading rhythm.",
    metaDescription:
      "Discover the latest self-growth, psychology, and productivity books on JawaShelf with reading time estimates and daily goal tracking.",
    keywords: [
      "self-help",
      "self-growth",
      "personal growth",
      "productivity",
      "psychology",
      "habits",
      "mindfulness",
    ],
  },
  {
    slug: "history",
    label: "History",
    heading: "Latest History Books",
    title: "Latest History Books — JawaShelf",
    subject: "history",
    intro:
      "Deeply researched chronicles, forgotten turning points, and sweeping portraits of eras past. Explore recent history books verified in our live catalog.",
    metaDescription:
      "Explore the latest history books and world chronicles on JawaShelf with full edition metadata, summaries, and reading tracker tools.",
    keywords: ["history", "historical", "world war", "ancient", "civilization"],
  },
];

const GENRE_MAP = new Map<string, GenreDefinition>(
  GENRES.map((genre) => [genre.slug, genre])
);

export function getGenreBySlug(slug?: string | string[]): GenreDefinition | null {
  if (typeof slug !== "string") return null;
  return GENRE_MAP.get(slug.toLowerCase()) ?? null;
}

/**
 * Maps arbitrary Google Books category strings (e.g. "Fiction / Science Fiction / Space Opera")
 * to matching canonical JawaShelf genre landing pages.
 */
export function matchGenresForCategories(
  categories: string[] = [],
  limit = 3
): GenreDefinition[] {
  if (!Array.isArray(categories) || categories.length === 0) return [];
  const normalized = categories
    .filter((c): c is string => typeof c === "string")
    .map((c) => c.toLowerCase());
  const haystack = normalized.join(" | ");

  const matched: GenreDefinition[] = [];
  const seen = new Set<string>();

  for (const genre of GENRES) {
    if (matched.length >= limit) break;
    const isHit = genre.keywords.some((kw) => haystack.includes(kw));
    if (isHit && !seen.has(genre.slug)) {
      seen.add(genre.slug);
      matched.push(genre);
    }
  }

  return matched;
}
