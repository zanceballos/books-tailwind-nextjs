import React from "react";
import {
  getGoogleBookById,
  GoogleBooksUpstreamError,
  sanitizeRequestId,
  searchCuratedBooks,
} from "../../../lib/googleBooks";
import { isValidBookId } from "../../../lib/rateLimit";
import EditorialBookDetail from "../../../components/BookDetails/EditorialBookDetail";
import { JawaErrorView } from "../../../components/ErrorBoundary";
import { SeoHead } from "../../../components/Global/SeoHead";
import { CANONICAL_SITE_URL } from "../../../config";

export default function BookDetailPage({
  book,
  rawBook,
  similarBooks,
  errorStatus,
  isRateLimited,
}) {
  if (errorStatus || !book) {
    return (
      <>
        <SeoHead
          title={
            isRateLimited ? "Quota Breather | Bookify" : "Sandcrawler Snag | Bookify"
          }
          noindex
        />
        <JawaErrorView
          statusCode={errorStatus || 502}
          isRateLimited={Boolean(isRateLimited)}
        />
      </>
    );
  }

  const canonicalPath = `/books/details/${encodeURIComponent(book.id)}`;
  const description = (book.description || book.textSnippet || "")
    .slice(0, 160)
    .trim();
  const bookSchema = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    url: `${CANONICAL_SITE_URL}${canonicalPath}`,
    author: book.authors.map((name) => ({ "@type": "Person", name })),
    ...(book.isbn13 || book.isbn10 ? { isbn: book.isbn13 || book.isbn10 } : {}),
    ...(book.publishedDate ? { datePublished: book.publishedDate } : {}),
    ...(book.pageCount ? { numberOfPages: book.pageCount } : {}),
    ...(book.coverUrl ? { image: book.coverUrl } : {}),
    ...(book.publisher ? { publisher: { "@type": "Organization", name: book.publisher } } : {}),
    ...(description ? { description } : {}),
    ...(book.language ? { inLanguage: book.language } : {}),
  };

  return (
    <>
      <SeoHead
        title={`${book.title}${book.authors[0] ? ` by ${book.authors[0]}` : ""} · Bookify`}
        description={
          description ||
          `Read details, track pages, and save quotes for ${book.title} on Bookify.`
        }
        canonicalPath={canonicalPath}
        ogImage={book.coverUrl || book.openLibraryCoverUrl}
        ogType="book"
        jsonLd={bookSchema}
      />
      <EditorialBookDetail
        book={book}
        rawBook={rawBook}
        similarBooks={similarBooks}
      />
    </>
  );
}

export async function getServerSideProps(context) {
  const bookid = context.params?.bookid;
  if (!isValidBookId(bookid)) {
    context.res.setHeader("Cache-Control", "no-store");
    return { notFound: true };
  }

  const requestId = sanitizeRequestId(context.req?.headers?.["x-request-id"]);

  let detailResult;
  try {
    detailResult = await getGoogleBookById(bookid.trim(), {
      country: "SG",
      includeRaw: true,
      requestId,
    });
  } catch (error) {
    const upstream = error instanceof GoogleBooksUpstreamError;
    const status = upstream ? error.status : 500;
    console.error(
      JSON.stringify({
        evt: "ssr_book_detail_error",
        requestId,
        bookId: bookid.trim(),
        status,
        message: error?.message,
        ...(upstream ? error.meta : {}),
      })
    );
    context.res.statusCode = status;
    context.res.setHeader("Cache-Control", "no-store");
    return {
      props: {
        book: null,
        rawBook: null,
        similarBooks: [],
        errorStatus: status,
        isRateLimited: status === 429,
      },
    };
  }

  const { book, raw } = detailResult;
  if (!book) {
    context.res.setHeader("Cache-Control", "no-store");
    return { notFound: true };
  }

  const primaryAuthor = book.authors[0];
  const primaryCategory = book.categories[0];

  let similarBooks = [];
  if (primaryAuthor) {
    similarBooks = await searchCuratedBooks(
      { inauthor: primaryAuthor },
      { limit: 10 }
    );
  } else if (primaryCategory) {
    similarBooks = await searchCuratedBooks(
      { subject: primaryCategory },
      { limit: 10 }
    );
  }

  // Exclude current book from similar carousel
  similarBooks = similarBooks.filter((item) => item.id !== book.id);

  context.res.setHeader(
    "Cache-Control",
    "public, s-maxage=86400, stale-while-revalidate=604800"
  );

  return {
    props: {
      book,
      rawBook: raw || null,
      similarBooks,
      errorStatus: null,
      isRateLimited: false,
    },
  };
}
