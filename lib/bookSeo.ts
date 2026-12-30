import { CANONICAL_SITE_URL } from "../config";
import type { Book } from "./googleBooks";

function cleanPlainText(input?: string | null): string {
  if (!input) return "";
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function truncateMetaDescription(
  input?: string | null,
  maxLength = 158
): string {
  const cleaned = cleanPlainText(input);
  if (!cleaned) return "";
  if (cleaned.length <= maxLength) return cleaned;

  const sliced = cleaned.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  const cutoff = lastSpace >= Math.floor(maxLength * 0.65) ? lastSpace : sliced.length;
  return `${sliced.slice(0, cutoff).replace(/[,:;.\s-]+$/, "")}…`;
}

export function buildBookSeo(book: Book) {
  const canonicalPath = `/books/details/${encodeURIComponent(book.id)}`;
  const primaryAuthor = book.authors?.[0] || "";
  const primaryGenre = book.categories?.[0] || "";

  const title = `${book.title}${
    primaryAuthor ? ` by ${primaryAuthor}` : ""
  } — Summary, Vibe & Similar Books | JawaShelf`;

  const rawDesc = cleanPlainText(book.description || book.textSnippet);
  const fallbackDesc = `Discover ${book.title}${
    primaryAuthor ? ` by ${primaryAuthor}` : ""
  }${primaryGenre ? ` (${primaryGenre})` : ""} — spoiler-free summary, vibe notes, similar books, and reading tracker tools on JawaShelf.`;

  const description = truncateMetaDescription(rawDesc || fallbackDesc, 158);
  const image = book.coverUrl || book.openLibraryCoverUrl || undefined;
  const isbn = book.isbn13 || book.isbn10 || undefined;

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    url: `${CANONICAL_SITE_URL}${canonicalPath}`,
    ...(book.authors?.length
      ? {
          author: book.authors.map((name) => ({
            "@type": "Person",
            name,
          })),
        }
      : {}),
    ...(isbn ? { isbn } : {}),
    ...(book.publishedDate ? { datePublished: book.publishedDate } : {}),
    ...(book.categories?.length ? { genre: book.categories.slice(0, 4) } : {}),
    ...(book.pageCount ? { numberOfPages: book.pageCount } : {}),
    ...(image ? { image } : {}),
    ...(book.publisher
      ? { publisher: { "@type": "Organization", name: book.publisher } }
      : {}),
    ...(description ? { description } : {}),
    ...(book.language ? { inLanguage: book.language } : {}),
  };

  return {
    canonicalPath,
    title,
    description,
    ogImage: image || null,
    jsonLd,
  };
}
