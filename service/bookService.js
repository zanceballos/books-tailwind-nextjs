import { searchGoogleBooks } from "../lib/googleBooks";

const DEFAULT_HERO_IMAGE = "/default-book.svg";

export const fetchHeroImages = async () => {
  const requests = [
    searchGoogleBooks({
      query: { subject: "fiction" },
      orderBy: "newest",
      langRestrict: "en",
      maxResults: 3,
    }),
    searchGoogleBooks({
      query: { intitle: "bestseller" },
      orderBy: "relevance",
      langRestrict: "en",
      maxResults: 3,
    }),
    searchGoogleBooks({
      query: { inauthor: "Haruki Murakami" },
      orderBy: "relevance",
      langRestrict: "en",
      maxResults: 3,
    }),
    searchGoogleBooks({
      query: "life of pi",
      orderBy: "relevance",
      langRestrict: "en",
      maxResults: 3,
    }),
  ];

  try {
    const [newReleasesRes, topBooksRes, topAuthorsRes, bestsellerRes] =
      await Promise.all(requests);

    const pickCover = (result) =>
      result.books.find((book) => book.coverUrl)?.coverUrl ||
      DEFAULT_HERO_IMAGE;

    return {
      newReleases: pickCover(newReleasesRes),
      topBooks: pickCover(topBooksRes),
      topAuthors: pickCover(topAuthorsRes),
      bestSellers: pickCover(bestsellerRes),
    };
  } catch (error) {
    console.error("Error in bookService:", error?.message || error);
    return {
      newReleases: DEFAULT_HERO_IMAGE,
      topBooks: DEFAULT_HERO_IMAGE,
      topAuthors: DEFAULT_HERO_IMAGE,
      bestSellers: DEFAULT_HERO_IMAGE,
    };
  }
};
