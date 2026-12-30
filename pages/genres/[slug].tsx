import React from "react";
import type { GetServerSideProps } from "next";
import NextLink from "next/link";
import {
  Box,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { FiArrowRight, FiChevronRight } from "react-icons/fi";
import {
  GoogleBooksUpstreamError,
  sanitizeRequestId,
  searchGoogleBooks,
  type Book,
} from "../../lib/googleBooks";
import {
  GENRES,
  getGenreBySlug,
  type GenreDefinition,
} from "../../lib/genres";
import { CANONICAL_SITE_URL } from "../../config";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookCard } from "../../components/BookUI/BookCard";
import { JawaErrorView } from "../../components/ErrorBoundary";
import { SeoHead } from "../../components/Global/SeoHead";
import { SourceTransparencyPill } from "../../components/ui/SourceTransparencyPill";

interface GenrePageProps {
  genre: GenreDefinition | null;
  books: Book[];
  errorStatus: number | null;
  isRateLimited: boolean;
}

function trimBookForList(book: Book): Book {
  return {
    ...book,
    description:
      book.description.length > 420
        ? `${book.description.slice(0, 420).trimEnd()}…`
        : book.description,
    textSnippet: null,
  };
}

export default function GenrePage({
  genre,
  books,
  errorStatus,
  isRateLimited,
}: GenrePageProps) {
  if (errorStatus || !genre) {
    return (
      <>
        <SeoHead
          title={
            genre
              ? genre.title
              : isRateLimited
              ? "Quota Breather | JawaShelf"
              : "Genre Unavailable | JawaShelf"
          }
          description={genre?.metaDescription}
          canonicalPath={genre ? `/genres/${genre.slug}` : undefined}
          noindex
        />
        <JawaErrorView
          statusCode={errorStatus || 502}
          isRateLimited={isRateLimited}
        />
      </>
    );
  }

  const canonicalPath = `/genres/${genre.slug}`;
  const canonicalUrl = `${CANONICAL_SITE_URL}${canonicalPath}`;

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: genre.heading,
    description: genre.metaDescription,
    url: canonicalUrl,
    mainEntity: {
      "@type": "ItemList",
      name: genre.heading,
      numberOfItems: books.length,
      itemListElement: books.map((book, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: `${CANONICAL_SITE_URL}/books/details/${encodeURIComponent(book.id)}`,
        name: book.title,
      })),
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: `${CANONICAL_SITE_URL}/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Explore",
        item: `${CANONICAL_SITE_URL}/explore`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: genre.label,
        item: canonicalUrl,
      },
    ],
  };

  const otherGenres = GENRES.filter((item) => item.slug !== genre.slug);

  return (
    <>
      <SeoHead
        title={genre.title}
        description={genre.metaDescription}
        canonicalPath={canonicalPath}
        jsonLd={[collectionJsonLd, breadcrumbJsonLd]}
      />

      <Stack spacing={7}>
        {/* Breadcrumb */}
        <Breadcrumb
          spacing="8px"
          separator={
            <Icon
              as={FiChevronRight}
              color={EDITORIAL_TOKENS.colors.inkSubtle}
            />
          }
          fontSize="xs"
          color={EDITORIAL_TOKENS.colors.inkMuted}
        >
          <BreadcrumbItem>
            <BreadcrumbLink as={NextLink} href="/">
              Home
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <BreadcrumbLink as={NextLink} href="/explore">
              Explore
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>
            <BreadcrumbLink
              color={EDITORIAL_TOKENS.colors.ink}
              fontWeight={600}
            >
              {genre.label}
            </BreadcrumbLink>
          </BreadcrumbItem>
        </Breadcrumb>

        {/* Editorial Genre Header */}
        <Box>
          <Flex
            direction={{ base: "column", md: "row" }}
            justify="space-between"
            align={{ base: "flex-start", md: "flex-end" }}
            gap={4}
          >
            <Box maxW="680px">
              <HStack spacing={2.5} flexWrap="wrap">
                <Heading
                  as="h1"
                  fontFamily={EDITORIAL_TOKENS.fonts.display}
                  fontSize={{ base: "2xl", md: "4xl" }}
                  color={EDITORIAL_TOKENS.colors.ink}
                  lineHeight="1.15"
                >
                  {genre.heading}
                </Heading>
                <SourceTransparencyPill source="Live catalog" />
              </HStack>

              <Text
                fontFamily={EDITORIAL_TOKENS.fonts.serif}
                fontSize={{ base: "sm", md: "md" }}
                lineHeight="1.75"
                color={EDITORIAL_TOKENS.colors.inkMuted}
                mt={2.5}
              >
                {genre.intro}
              </Text>
            </Box>

            <Button
              as={NextLink}
              href={`/explore?subject=${encodeURIComponent(genre.subject)}`}
              size="sm"
              variant="editorialOutline"
              rightIcon={<Icon as={FiArrowRight} boxSize={3.5} />}
              flexShrink={0}
            >
              Filter in Explore
            </Button>
          </Flex>

          {/* Crawl-Friendly Genre Navigation Bar */}
          <Flex
            as="nav"
            aria-label="Browse genres"
            gap={5}
            overflowX="auto"
            mt={6}
            borderBottom="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
            className="editorial-scroll"
          >
            {GENRES.map((item) => {
              const isActive = item.slug === genre.slug;
              return (
                <Text
                  key={item.slug}
                  as={NextLink}
                  href={`/genres/${item.slug}`}
                  flexShrink={0}
                  pb={2.5}
                  fontSize="sm"
                  fontWeight={isActive ? 600 : 500}
                  color={
                    isActive
                      ? EDITORIAL_TOKENS.colors.ink
                      : EDITORIAL_TOKENS.colors.inkMuted
                  }
                  borderBottom="2px solid"
                  borderColor={
                    isActive ? EDITORIAL_TOKENS.colors.accent : "transparent"
                  }
                  mb="-1px"
                  transition="color 0.15s ease, border-color 0.15s ease"
                  _hover={{ color: EDITORIAL_TOKENS.colors.ink }}
                  aria-current={isActive ? "page" : undefined}
                >
                  {item.label}
                </Text>
              );
            })}
          </Flex>
        </Box>

        {/* Server-Rendered Book Grid */}
        {books.length > 0 ? (
          <SimpleGrid
            columns={{ base: 2, sm: 3, md: 4, xl: 5 }}
            spacing={{ base: 4, md: 6 }}
          >
            {books.map((book, idx) => (
              <BookCard key={book.id} book={book} matIndex={idx} />
            ))}
          </SimpleGrid>
        ) : (
          <Box
            py={12}
            px={6}
            textAlign="center"
            borderY="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            <Heading
              as="h2"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize="xl"
              color={EDITORIAL_TOKENS.colors.ink}
              mb={2}
            >
              No {genre.label.toLowerCase()} editions returned right now
            </Heading>
            <Text
              fontSize="sm"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              mb={4}
            >
              Try browsing all subjects or asking Jawa AI for recommendations in
              this genre.
            </Text>
            <Button
              as={NextLink}
              href={`/explore?subject=${encodeURIComponent(genre.subject)}`}
              size="sm"
              variant="editorial"
            >
              Open Explore Library
            </Button>
          </Box>
        )}

        {/* Editorial Cross-Genre Internal Links */}
        <Box
          as="section"
          pt={7}
          borderTop="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
        >
          <Heading
            as="h2"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize="lg"
            color={EDITORIAL_TOKENS.colors.ink}
            mb={3}
          >
            Explore More Genres
          </Heading>
          <Flex wrap="wrap" columnGap={6} rowGap={2.5}>
            {otherGenres.map((item) => (
              <Text
                key={item.slug}
                as={NextLink}
                href={`/genres/${item.slug}`}
                fontSize="sm"
                fontWeight={500}
                color={EDITORIAL_TOKENS.colors.inkMuted}
                _hover={{
                  color: EDITORIAL_TOKENS.colors.accent,
                  textDecoration: "underline",
                }}
                textUnderlineOffset="3px"
              >
                {item.heading}
              </Text>
            ))}
          </Flex>
        </Box>
      </Stack>
    </>
  );
}

export const getServerSideProps: GetServerSideProps<GenrePageProps> = async ({
  params,
  req,
  res,
}) => {
  const genre = getGenreBySlug(params?.slug);
  if (!genre) {
    res.setHeader("Cache-Control", "no-store");
    return { notFound: true };
  }

  const requestId = sanitizeRequestId(req?.headers?.["x-request-id"]);

  try {
    let result = await searchGoogleBooks({
      query: { subject: genre.subject },
      orderBy: "newest",
      langRestrict: "en",
      strictQuality: true,
      targetCount: 15,
      maxResults: 15,
      revalidate: 3600,
    });

    if (result.books.length === 0) {
      result = await searchGoogleBooks({
        query: { subject: genre.subject },
        orderBy: "relevance",
        langRestrict: "en",
        strictQuality: true,
        targetCount: 15,
        maxResults: 15,
        revalidate: 3600,
      });
    }

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=86400, stale-while-revalidate=604800"
    );

    return {
      props: {
        genre,
        books: result.books.map(trimBookForList),
        errorStatus: null,
        isRateLimited: false,
      },
    };
  } catch (error) {
    const upstream = error instanceof GoogleBooksUpstreamError;
    const status = upstream ? error.status : 500;
    console.error(
      JSON.stringify({
        evt: "ssr_genre_error",
        requestId,
        slug: genre.slug,
        status,
        message: error instanceof Error ? error.message : String(error),
        ...(upstream ? error.meta : {}),
      })
    );
    res.statusCode = status;
    res.setHeader("Cache-Control", "no-store");
    return {
      props: {
        genre,
        books: [],
        errorStatus: status,
        isRateLimited: status === 429,
      },
    };
  }
};
