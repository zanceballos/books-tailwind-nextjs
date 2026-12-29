import React, { useState } from "react";
import { Box, Flex, Heading, SimpleGrid, Stack, Text } from "@chakra-ui/react";
import { searchCuratedBooks, type Book } from "../lib/googleBooks";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import { BookCard } from "../components/BookUI/BookCard";
import { SeoHead } from "../components/Global/SeoHead";

interface TrendingPageProps {
  collections: {
    overall: Book[];
    fiction: Book[];
    nonfiction: Book[];
    fantasy: Book[];
    mystery: Book[];
  };
}

const TABS = [
  { key: "overall", label: "Top Overall" },
  { key: "fiction", label: "Literary & Fiction" },
  { key: "nonfiction", label: "Non-Fiction" },
  { key: "fantasy", label: "Fantasy" },
  { key: "mystery", label: "Mystery & Thriller" },
] as const;

export default function TrendingPage({ collections }: TrendingPageProps) {
  const [activeTab, setActiveTab] =
    useState<keyof TrendingPageProps["collections"]>("overall");

  const books = collections[activeTab] || [];

  return (
    <>
      <SeoHead
        title="Trending Books · Bookify"
        description="Explore new and trending books filtered for verified covers, real authors, and rich reading metadata."
        canonicalPath="/trending"
      />

      <Stack spacing={7}>
        {/* Open Editorial Header */}
        <Box>
          <Heading
            as="h1"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize={{ base: "2xl", md: "4xl" }}
            color={EDITORIAL_TOKENS.colors.ink}
          >
            New &amp; Trending Reads
          </Heading>
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.serif}
            fontSize="md"
            color={EDITORIAL_TOKENS.colors.inkMuted}
            mt={2}
            maxW="580px"
          >
            Ranked editorial picks filtered for verified covers, real authors,
            and rich reading metadata. Click any cover for an instant preview.
          </Text>

          <Flex
            gap={6}
            overflowX="auto"
            mt={6}
            borderBottom="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
            className="editorial-scroll"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <Box
                  key={tab.key}
                  as="button"
                  type="button"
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
                  onClick={() => setActiveTab(tab.key)}
                >
                  {tab.label}
                </Box>
              );
            })}
          </Flex>
        </Box>

        {/* Ranked Editorial Grid */}
        <SimpleGrid
          columns={{ base: 2, sm: 3, md: 4, xl: 5 }}
          spacing={{ base: 4, md: 6 }}
        >
          {books.map((book, idx) => (
            <BookCard
              key={book.id}
              book={book}
              rank={idx + 1}
              matIndex={idx}
            />
          ))}
        </SimpleGrid>
      </Stack>
    </>
  );
}

function trimForListPayload(books: Book[]): Book[] {
  return books.map((b) => ({
    ...b,
    description:
      b.description.length > 420
        ? `${b.description.slice(0, 420).trimEnd()}…`
        : b.description,
    textSnippet: null,
  }));
}

export async function getStaticProps() {
  const [overall, fiction, nonfiction, fantasy, mystery] = await Promise.all([
    searchCuratedBooks("bestseller award winning book", {
      limit: 12,
      orderBy: "relevance",
    }),
    searchCuratedBooks({ subject: "fiction" }, {
      limit: 12,
      orderBy: "newest",
    }),
    searchCuratedBooks({ subject: "nonfiction" }, {
      limit: 12,
      orderBy: "relevance",
    }),
    searchCuratedBooks({ subject: "fantasy" }, {
      limit: 12,
      orderBy: "relevance",
    }),
    searchCuratedBooks({ subject: "mystery" }, {
      limit: 12,
      orderBy: "relevance",
    }),
  ]);

  return {
    props: {
      collections: {
        overall: trimForListPayload(overall),
        fiction: trimForListPayload(fiction),
        nonfiction: trimForListPayload(nonfiction),
        fantasy: trimForListPayload(fantasy),
        mystery: trimForListPayload(mystery),
      },
    },
    revalidate: 21600,
  };
}
