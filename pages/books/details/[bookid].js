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
import { buildBookSeo } from "../../../lib/bookSeo";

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
            isRateLimited ? "Quota Breather | JawaShelf" : "Sandcrawler Snag | JawaShelf"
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

  const seo = buildBookSeo(book);

  return (
    <>
      <SeoHead
        title={seo.title}
        description={seo.description}
        canonicalPath={seo.canonicalPath}
        ogImage={seo.ogImage}
        ogType="book"
        jsonLd={seo.jsonLd}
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
