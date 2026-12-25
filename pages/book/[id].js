import React from "react";
import { getGoogleBookById, searchCuratedBooks } from "../../lib/googleBooks";
import { isValidBookId } from "../../lib/rateLimit";
import EditorialBookDetail from "../../components/BookDetails/EditorialBookDetail";

export default function BookAliasPage({ book, rawBook, similarBooks }) {
  return (
    <EditorialBookDetail
      book={book}
      rawBook={rawBook}
      similarBooks={similarBooks}
    />
  );
}

export async function getServerSideProps(context) {
  const id = context.params?.id;
  if (!isValidBookId(id)) {
    return { notFound: true };
  }

  try {
    const { book, raw } = await getGoogleBookById(id.trim(), {
      country: "SG",
      includeRaw: true,
    });

    if (!book) {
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

    similarBooks = similarBooks.filter((item) => item.id !== book.id);

    return {
      props: {
        book,
        rawBook: raw || null,
        similarBooks,
      },
    };
  } catch (error) {
    console.error("Error loading book alias detail:", error);
    return { notFound: true };
  }
}
