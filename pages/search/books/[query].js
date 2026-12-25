import React, { useState } from "react";
import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { FiSearch } from "react-icons/fi";
import { searchGoogleBooks } from "../../../lib/googleBooks";
import { stripControlChars } from "../../../lib/rateLimit";
import { EDITORIAL_TOKENS } from "../../../theme/editorialTheme";
import { BookCard } from "../../../components/BookUI/BookCard";
import { JawaMascot } from "../../../components/mascots/JawaMascot";

export default function SearchBookPage({
  query = "",
  books = [],
  totalItems = 0,
  orderBy = "relevance",
  freeOnly = false,
}) {
  const router = useRouter();
  const [inputValue, setInputValue] = useState(query);

  const handleSearch = (e) => {
    e.preventDefault();
    const cleaned = inputValue.trim();
    if (!cleaned) return;
    router.push(`/search/books/${encodeURIComponent(cleaned)}`);
  };

  const buildFilterUrl = (nextOrder, nextFree) => {
    const params = new URLSearchParams();
    if (nextOrder !== "relevance") params.set("orderBy", nextOrder);
    if (nextFree) params.set("filter", "free-ebooks");
    const qs = params.toString();
    return `/search/books/${encodeURIComponent(query)}${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <Head>
        <title>{`Search: ${query} · Bookify`}</title>
      </Head>

      <Stack spacing={7}>
        {/* Open Editorial Search Header */}
        <Box>
          <Flex
            direction={{ base: "column", md: "row" }}
            justify="space-between"
            align={{ base: "flex-start", md: "flex-end" }}
            gap={4}
            mb={5}
          >
            <Box>
              <Heading
                as="h1"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize={{ base: "2xl", md: "4xl" }}
                color={EDITORIAL_TOKENS.colors.ink}
              >
                Results for &ldquo;{query}&rdquo;
              </Heading>
              <Text fontSize="sm" color={EDITORIAL_TOKENS.colors.inkMuted} mt={1}>
                Showing {books.length} verified editions out of{" "}
                {totalItems.toLocaleString()} matches
              </Text>
            </Box>

            <Button
              as={NextLink}
              href={`/jawa-search/${encodeURIComponent(query)}`}
              size="sm"
              variant="editorialSoft"
            >
              Try as Jawa AI Mood
            </Button>
          </Flex>

          <Box as="form" onSubmit={handleSearch}>
            <InputGroup size="lg">
              <InputLeftElement pointerEvents="none" h="100%">
                <Icon as={FiSearch} color={EDITORIAL_TOKENS.colors.inkMuted} />
              </InputLeftElement>
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Refine your search..."
                bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                border="1px solid"
                borderColor={EDITORIAL_TOKENS.colors.border}
                color={EDITORIAL_TOKENS.colors.ink}
                borderRadius="12px"
                fontSize="sm"
                pr="104px"
                _focus={{
                  borderColor: EDITORIAL_TOKENS.colors.accent,
                  boxShadow: "none",
                }}
              />
              <InputRightElement width="auto" h="100%" pr={1.5}>
                <Button type="submit" size="sm" variant="editorial" px={4}>
                  Search
                </Button>
              </InputRightElement>
            </InputGroup>
          </Box>

          <Flex
            align="center"
            justify="space-between"
            gap={4}
            mt={5}
            borderBottom="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
            flexWrap="wrap"
          >
            <HStack spacing={6}>
              <Box
                as={NextLink}
                href={buildFilterUrl("relevance", freeOnly)}
                pb={2.5}
                fontSize="sm"
                fontWeight={orderBy === "relevance" ? 600 : 500}
                color={
                  orderBy === "relevance"
                    ? EDITORIAL_TOKENS.colors.ink
                    : EDITORIAL_TOKENS.colors.inkMuted
                }
                borderBottom="2px solid"
                borderColor={
                  orderBy === "relevance"
                    ? EDITORIAL_TOKENS.colors.accent
                    : "transparent"
                }
                mb="-1px"
              >
                Most Relevant
              </Box>
              <Box
                as={NextLink}
                href={buildFilterUrl("newest", freeOnly)}
                pb={2.5}
                fontSize="sm"
                fontWeight={orderBy === "newest" ? 600 : 500}
                color={
                  orderBy === "newest"
                    ? EDITORIAL_TOKENS.colors.ink
                    : EDITORIAL_TOKENS.colors.inkMuted
                }
                borderBottom="2px solid"
                borderColor={
                  orderBy === "newest"
                    ? EDITORIAL_TOKENS.colors.accent
                    : "transparent"
                }
                mb="-1px"
              >
                Newest First
              </Box>
            </HStack>

            <Box
              as={NextLink}
              href={buildFilterUrl(orderBy, !freeOnly)}
              pb={2.5}
              fontSize="xs"
              fontWeight={600}
              color={
                freeOnly
                  ? EDITORIAL_TOKENS.colors.accent
                  : EDITORIAL_TOKENS.colors.inkMuted
              }
              _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
            >
              {freeOnly ? "Free eBooks Only · Active" : "Filter: Free eBooks Only"}
            </Box>
          </Flex>
        </Box>

        {books.length === 0 ? (
          <Flex
            direction="column"
            align="center"
            justify="center"
            borderY="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
            py={12}
            px={6}
            textAlign="center"
          >
            <Box mb={3}>
              <JawaMascot mood="searching" size={146} />
            </Box>
            <Heading
              as="h2"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize="xl"
              mb={2}
            >
              No luck in the dunes!
            </Heading>
            <Text
              fontSize="sm"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              mb={5}
              maxW="420px"
            >
              Try another title, author, or reading mood.
            </Text>
            <Button
              as={NextLink}
              href={`/jawa-search/${encodeURIComponent(query)}`}
              variant="editorial"
              size="sm"
            >
              Ask Jawa AI Instead
            </Button>
          </Flex>
        ) : (
          <SimpleGrid
            columns={{ base: 2, sm: 3, md: 4, xl: 5 }}
            spacing={{ base: 4, md: 6 }}
          >
            {books.map((book, idx) => (
              <BookCard key={book.id} book={book} matIndex={idx} />
            ))}
          </SimpleGrid>
        )}
      </Stack>
    </>
  );
}

export async function getServerSideProps(context) {
  const rawQuery =
    typeof context.params?.query === "string" ? context.params.query : "";
  const query = stripControlChars(rawQuery).slice(0, 200);
  const orderBy = context.query?.orderBy === "newest" ? "newest" : "relevance";
  const freeOnly = context.query?.filter === "free-ebooks";

  if (!query) {
    return {
      props: {
        query: "",
        books: [],
        totalItems: 0,
        orderBy,
        freeOnly,
      },
    };
  }

  try {
    const result = await searchGoogleBooks({
      query,
      orderBy,
      filter: freeOnly ? "free-ebooks" : undefined,
      printType: "books",
      strictQuality: true,
      targetCount: 20,
    });

    return {
      props: {
        query,
        books: result.books,
        totalItems: result.totalItems,
        orderBy,
        freeOnly,
      },
    };
  } catch (error) {
    console.error("Error in SearchBook getServerSideProps:", error);
    return {
      props: {
        query,
        books: [],
        totalItems: 0,
        orderBy,
        freeOnly,
      },
    };
  }
}
