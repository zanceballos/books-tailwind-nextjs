import React from "react";
import NextLink from "next/link";
import {
  Box,
  Flex,
  Heading,
  HStack,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { searchCuratedBooks } from "../lib/googleBooks";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import EditorialHero from "../components/Home/EditorialHero";
import CurrentlyReadingCard from "../components/Home/CurrentlyReadingCard";
import BookCarousel from "../components/Home/BookCarousel";
import { ScheduleReadingWidget } from "../components/BookUI/ScheduleReadingWidget";
import { WrappedHomeTeaser } from "../components/Home/WrappedHomeTeaser";
import { SeoHead } from "../components/Global/SeoHead";
import { CANONICAL_SITE_URL } from "../config";
import { FadeInSection } from "../components/motion/MotionPrimitives";

const AUTHOR_SPOTLIGHTS = [
  { name: "Haruki Murakami", note: "Surreal & meditative" },
  { name: "Donna Tartt", note: "Atmospheric literary fiction" },
  { name: "Taylor Jenkins Reid", note: "Character-driven drama" },
  { name: "James Clear", note: "Habits & clarity" },
  { name: "Agatha Christie", note: "Classic mysteries" },
  { name: "Brandon Sanderson", note: "Expansive fantasy" },
];

const GENRE_INDEX = [
  { label: "Fantasy", subject: "fantasy" },
  { label: "Science Fiction", subject: "science fiction" },
  { label: "Thriller", subject: "thriller" },
  { label: "Romance", subject: "romance" },
  { label: "Non-Fiction", subject: "nonfiction" },
  { label: "Mystery", subject: "mystery" },
  { label: "Classics", subject: "classics" },
  { label: "Self-Growth", subject: "self-help" },
];

export default function Home({
  featuredBooks = [],
  newReleases = [],
  topBooks = [],
  bestSellers = [],
  thrillerBooks = [],
  fantasyBooks = [],
}) {
  return (
    <>
      <SeoHead
        title="JawaShelf — AI Book Discovery, Spoiler-Free Recaps & Reading Tracker"
        description="Discover your next favorite book with Jawa AI search, spoiler-free recaps, personalized match explanations, and custom cloud bookshelves synced in real time."
        canonicalPath="/"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "JawaShelf",
          url: `${CANONICAL_SITE_URL}/`,
          description:
            "Discover your next favorite book with Jawa AI search, spoiler-free recaps, personalized match explanations, and custom cloud bookshelves synced in real time.",
          potentialAction: {
            "@type": "SearchAction",
            target: `${CANONICAL_SITE_URL}/search/books/{search_term_string}`,
            "query-input": "required name=search_term_string",
          },
        }}
      />

      <Stack spacing={{ base: 9, md: 11 }}>
        {/* 1. Editorial Hero Section */}
        <FadeInSection yOffset={10}>
          <EditorialHero featuredBooks={featuredBooks} />
        </FadeInSection>

        {/* 2. Reader Companion Strip (Currently Reading + Schedule Reading) */}
        <FadeInSection delay={0.05}>
          <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={5}>
            <CurrentlyReadingCard />
            <ScheduleReadingWidget compact />
          </SimpleGrid>
        </FadeInSection>

        {/* Compact Ex-Libris Weekly Teaser Strip */}
        <WrappedHomeTeaser />

        {/* 3. Editorial Genre & Author Index (Flat, Hairline-Ruled, Zero Pill/Box Clutter) */}
        <FadeInSection as="section">
          <SimpleGrid
            columns={{ base: 1, lg: 12 }}
            spacing={{ base: 7, lg: 10 }}
            py={6}
            borderTop="1px solid"
            borderBottom="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            {/* Browse by Genre */}
            <Box gridColumn={{ lg: "span 5" }}>
              <Heading
                as="h2"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize="lg"
                color={EDITORIAL_TOKENS.colors.ink}
                mb={3}
              >
                Browse by Subject
              </Heading>
              <SimpleGrid columns={2} columnGap={6} rowGap={0}>
                {GENRE_INDEX.map((genre) => (
                  <Flex
                    key={genre.label}
                    as={NextLink}
                    href={`/explore?subject=${encodeURIComponent(genre.subject)}`}
                    align="center"
                    justify="space-between"
                    py={2.5}
                    borderBottom="1px solid"
                    borderColor={EDITORIAL_TOKENS.colors.borderSubtle}
                    color={EDITORIAL_TOKENS.colors.ink}
                    fontSize="sm"
                    fontWeight={500}
                    transition="color 0.15s ease"
                    _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
                  >
                    <Text>{genre.label}</Text>
                    <Text
                      as="span"
                      fontSize="xs"
                      color={EDITORIAL_TOKENS.colors.inkSubtle}
                    >
                      →
                    </Text>
                  </Flex>
                ))}
              </SimpleGrid>
            </Box>

            {/* Author Spotlights */}
            <Box gridColumn={{ lg: "span 7" }}>
              <Heading
                as="h2"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize="lg"
                color={EDITORIAL_TOKENS.colors.ink}
                mb={3}
              >
                Author Spotlights
              </Heading>
              <SimpleGrid columns={{ base: 1, sm: 2 }} columnGap={8} rowGap={0}>
                {AUTHOR_SPOTLIGHTS.map((author) => (
                  <Flex
                    key={author.name}
                    as={NextLink}
                    href={`/explore?inauthor=${encodeURIComponent(author.name)}`}
                    direction="column"
                    py={2.5}
                    borderBottom="1px solid"
                    borderColor={EDITORIAL_TOKENS.colors.borderSubtle}
                    transition="color 0.15s ease"
                    role="group"
                  >
                    <Text
                      fontFamily={EDITORIAL_TOKENS.fonts.display}
                      fontSize="sm"
                      fontWeight={600}
                      color={EDITORIAL_TOKENS.colors.ink}
                      _groupHover={{ color: EDITORIAL_TOKENS.colors.accent }}
                    >
                      {author.name}
                    </Text>
                    <Text
                      fontSize="xs"
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      mt={0.5}
                    >
                      {author.note}
                    </Text>
                  </Flex>
                ))}
              </SimpleGrid>
            </Box>
          </SimpleGrid>
        </FadeInSection>

        {/* 4. Curated Book Carousels */}
        <FadeInSection>
          <BookCarousel
            id="new-releases"
            title="New Releases"
            subtitle="Fresh editions curated with verified cover art"
            books={newReleases}
            seeAllHref="/explore?subject=fiction&orderBy=newest"
          />
        </FadeInSection>

        <FadeInSection>
          <BookCarousel
            id="top-books"
            title="Top Books"
            subtitle="Beloved modern literature and reader favourites"
            books={topBooks}
            seeAllHref="/trending"
            showRanks
          />
        </FadeInSection>

        <FadeInSection>
          <BookCarousel
            id="best-sellers"
            title="Best Sellers & Essential Non-Fiction"
            subtitle="Ideas, habits, and stories that linger"
            books={bestSellers}
            seeAllHref="/explore?subject=self-help"
          />
        </FadeInSection>

        <FadeInSection>
          <BookCarousel
            id="thriller"
            title="Thriller & Mystery"
            subtitle="Late-night page-turners and sharp twists"
            books={thrillerBooks}
            seeAllHref="/explore?subject=thriller"
          />
        </FadeInSection>

        <FadeInSection>
          <BookCarousel
            id="fantasy"
            title="Fantasy Worlds"
            subtitle="Rich mythologies and immersive escapism"
            books={fantasyBooks}
            seeAllHref="/explore?subject=fantasy"
          />
        </FadeInSection>

        {/* Quiet Editorial Colophon Footer */}
        <Flex
          borderTop="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
          pt={6}
          pb={4}
          direction={{ base: "column", sm: "row" }}
          justify="space-between"
          align={{ base: "flex-start", sm: "center" }}
          gap={2}
          fontSize="xs"
          color={EDITORIAL_TOKENS.colors.inkMuted}
        >
          <Text>
            JawaShelf · Powered by Google Books API &amp; Jawa AI
          </Text>
          <HStack spacing={4}>
            <Text
              as={NextLink}
              href="/explore"
              _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
            >
              Explore
            </Text>
            <Text
              as={NextLink}
              href="/schedule"
              _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
            >
              Schedule
            </Text>
            <Text
              as={NextLink}
              href="/About"
              _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
            >
              About
            </Text>
          </HStack>
        </Flex>
      </Stack>
    </>
  );
}

export async function getStaticProps() {
  const [
    featuredBooks,
    newReleases,
    topBooks,
    bestSellers,
    thrillerBooks,
    fantasyBooks,
  ] = await Promise.all([
    searchCuratedBooks("bestseller literary fiction", {
      limit: 3,
      orderBy: "relevance",
    }),
    searchCuratedBooks({ subject: "fiction" }, {
      limit: 10,
      orderBy: "newest",
    }),
    searchCuratedBooks("award winning novel", {
      limit: 10,
      orderBy: "relevance",
    }),
    searchCuratedBooks("atomic habits psychology money", {
      limit: 10,
      orderBy: "relevance",
    }),
    searchCuratedBooks({ subject: "thriller" }, {
      limit: 10,
      orderBy: "relevance",
    }),
    searchCuratedBooks({ subject: "fantasy" }, {
      limit: 10,
      orderBy: "relevance",
    }),
  ]);

  return {
    props: {
      featuredBooks,
      newReleases,
      topBooks,
      bestSellers,
      thrillerBooks,
      fantasyBooks,
    },
    revalidate: 21600,
  };
}
