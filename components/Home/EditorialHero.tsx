import React, { useState } from "react";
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
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { FiArrowRight, FiSearch } from "react-icons/fi";
import type { Book } from "../../lib/googleBooks";
import { useAuth } from "../../service/AuthService";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookCover } from "../BookUI/BookCover";
import { useQuickPreview } from "../BookUI/QuickPreviewDrawer";
import { JawaMascot, type JawaMood } from "../mascots/JawaMascot";

const MOOD_SUGGESTIONS = [
  "Cozy rainy-day mystery under 250 pages",
  "Quiet literary fiction set in Japan",
  "Thoughtful non-fiction on creativity",
  "Atmospheric gothic fantasy",
];

const ARCH_MAT_COLORS = [
  EDITORIAL_TOKENS.colors.mats[0],
  EDITORIAL_TOKENS.colors.mats[1],
  EDITORIAL_TOKENS.colors.mats[0],
] as const;

export interface EditorialHeroProps {
  featuredBooks: Book[];
}

export function EditorialHero({ featuredBooks }: EditorialHeroProps) {
  const router = useRouter();
  const { currentUser } = useAuth();
  const { openPreview } = useQuickPreview();
  const [moodInput, setMoodInput] = useState("");
  const [jawaMood, setJawaMood] = useState<JawaMood>("idle");

  const firstName = currentUser?.displayName?.split(" ")[0] || null;
  const stagedBooks = featuredBooks.slice(0, 3);

  const handleMoodSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = moodInput.trim();
    if (!trimmed) return;
    setJawaMood("searching");
    router.push(`/jawa-search/${encodeURIComponent(trimmed)}`);
  };

  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="24px"
      p={{ base: 6, md: 9, xl: 10 }}
      boxShadow={EDITORIAL_TOKENS.shadows.card}
      position="relative"
      overflow="hidden"
    >
      <SimpleGrid
        columns={{ base: 1, xl: 12 }}
        spacing={{ base: 8, xl: 10 }}
        alignItems="center"
      >
        {/* Left: Editorial Copy + Primary CTA + Inline Jawa AI Mood Search */}
        <Stack spacing={5} gridColumn={{ xl: "span 6" }}>
          <Heading
            as="h1"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize={{ base: "3xl", md: "4xl", xl: "5xl" }}
            lineHeight="1.08"
            fontWeight={600}
            color={EDITORIAL_TOKENS.colors.ink}
          >
            {firstName ? (
              <>
                Happy Reading,{" "}
                <Text
                  as="span"
                  fontStyle="italic"
                  color={EDITORIAL_TOKENS.colors.accent}
                >
                  {firstName}
                </Text>
              </>
            ) : (
              <>
                Find Your Next{" "}
                <Text
                  as="span"
                  fontStyle="italic"
                  color={EDITORIAL_TOKENS.colors.accent}
                >
                  Great Read
                </Text>
              </>
            )}
          </Heading>

          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.serif}
            fontSize={{ base: "md", md: "17px" }}
            lineHeight="1.7"
            color={EDITORIAL_TOKENS.colors.inkMuted}
            maxW="520px"
          >
            Browse hand-filtered editions, describe the exact mood you are
            craving to Jawa AI, and keep a calm daily reading rhythm.
          </Text>

          <HStack spacing={3} pt={1} flexWrap="wrap">
            <Button
              as={NextLink}
              href="/explore"
              variant="editorial"
              size="md"
              px={6}
              rightIcon={<Icon as={FiArrowRight} />}
            >
              Explore Library
            </Button>
            <Button
              as={NextLink}
              href="/trending"
              variant="editorialOutline"
              size="md"
              px={5}
            >
              Trending Now
            </Button>
          </HStack>

          {/* Flat, Integrated Ask Jawa Mood Search */}
          <Box
            mt={2}
            pt={5}
            borderTop="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            <HStack spacing={2.5} mb={3} align="center">
              <Box flexShrink={0}>
                <JawaMascot
                  mood={jawaMood}
                  size={44}
                  showBadge={false}
                  ariaLabel="Ask Jawa AI mascot"
                />
              </Box>
              <Box>
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.display}
                  fontSize="md"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.ink}
                  lineHeight="1.2"
                >
                  Ask Jawa
                </Text>
                <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
                  Describe a mood, setting, or pace and Jawa will curate the
                  shelf.
                </Text>
              </Box>
            </HStack>

            <Box as="form" onSubmit={handleMoodSubmit}>
              <InputGroup size="md">
                <InputLeftElement pointerEvents="none">
                  <Icon
                    as={FiSearch}
                    color={EDITORIAL_TOKENS.colors.inkMuted}
                    boxSize={4}
                  />
                </InputLeftElement>
                <Input
                  value={moodInput}
                  onChange={(e) => setMoodInput(e.target.value)}
                  maxLength={240}
                  placeholder="Cozy rainy-day mystery under 250 pages..."
                  bg={EDITORIAL_TOKENS.colors.canvas}
                  border="1px solid"
                  borderColor={EDITORIAL_TOKENS.colors.border}
                  color={EDITORIAL_TOKENS.colors.ink}
                  borderRadius="10px"
                  fontSize="sm"
                  pr="96px"
                  _placeholder={{ color: EDITORIAL_TOKENS.colors.inkSubtle }}
                  _hover={{ borderColor: EDITORIAL_TOKENS.colors.borderStrong }}
                  _focus={{
                    borderColor: EDITORIAL_TOKENS.colors.accent,
                    boxShadow: "none",
                  }}
                  _focusVisible={{
                    borderColor: EDITORIAL_TOKENS.colors.accent,
                    boxShadow: "none",
                  }}
                />
                <InputRightElement width="auto" pr={1.5}>
                  <Button
                    type="submit"
                    size="sm"
                    variant="editorial"
                    borderRadius="8px"
                    px={4}
                  >
                    Curate
                  </Button>
                </InputRightElement>
              </InputGroup>
            </Box>

            <Wrap spacingX={3.5} spacingY={1.5} mt={2.5} align="center">
              <WrapItem>
                <Text fontSize="11px" color={EDITORIAL_TOKENS.colors.inkSubtle}>
                  Try:
                </Text>
              </WrapItem>
              {MOOD_SUGGESTIONS.map((suggestion) => (
                <WrapItem key={suggestion}>
                  <Button
                    size="xs"
                    variant="link"
                    color={EDITORIAL_TOKENS.colors.inkMuted}
                    fontWeight={500}
                    textDecoration="underline"
                    textDecorationColor={EDITORIAL_TOKENS.colors.borderStrong}
                    textUnderlineOffset="3px"
                    _hover={{
                      color: EDITORIAL_TOKENS.colors.accent,
                      textDecorationColor: EDITORIAL_TOKENS.colors.accent,
                    }}
                    onClick={() => {
                      setJawaMood("excited");
                      router.push(
                        `/jawa-search/${encodeURIComponent(suggestion)}`
                      );
                    }}
                  >
                    {suggestion}
                  </Button>
                </WrapItem>
              ))}
            </Wrap>
          </Box>
        </Stack>

        {/* Right: Tactile Featured Shelf Stage with 3 Arched Pedestals */}
        <Box gridColumn={{ xl: "span 6" }} pt={{ base: 2, xl: 0 }}>
          <Box position="relative" pb={5}>
            <SimpleGrid columns={3} spacing={{ base: 3, md: 5 }} alignItems="end">
              {stagedBooks.map((book, idx) => {
                const isCenter = idx === 1;
                return (
                  <Flex
                    key={book.id}
                    direction="column"
                    align="center"
                    position="relative"
                    zIndex={isCenter ? 2 : 1}
                    cursor="pointer"
                    onClick={() => openPreview(book)}
                    role="group"
                  >
                    {/* Arched Pedestal */}
                    <Flex
                      w="100%"
                      bg={ARCH_MAT_COLORS[idx % ARCH_MAT_COLORS.length]}
                      borderTopRadius="999px"
                      borderBottomRadius="12px"
                      px={{ base: 2.5, md: 4 }}
                      pt={{ base: 6, md: 8 }}
                      pb={{ base: 4, md: 5 }}
                      justify="center"
                      align="flex-end"
                      border="1px solid"
                      borderColor={EDITORIAL_TOKENS.colors.borderSubtle}
                      transform={isCenter ? "translateY(-10px)" : "none"}
                      transition="transform 0.25s ease, border-color 0.2s ease"
                      _groupHover={{
                        borderColor: EDITORIAL_TOKENS.colors.borderStrong,
                      }}
                    >
                      <BookCover
                        src={book.coverUrl ?? book.thumbnailUrl}
                        fallbackSrc={book.openLibraryCoverUrl}
                        isbn13={book.isbn13}
                        isbn10={book.isbn10}
                        title={book.title}
                        authors={book.authors}
                        size="full"
                        width="100%"
                        interactive
                      />
                    </Flex>
                  </Flex>
                );
              })}
            </SimpleGrid>

            {/* Subtle Physical Shelf Ledge */}
            <Box
              mt={1}
              h="12px"
              borderRadius="full"
              bgImage="linear-gradient(to bottom, var(--editorial-ledge-top), var(--editorial-ledge-bottom))"
              border="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
              boxShadow={EDITORIAL_TOKENS.shadows.shelfLedge}
            />
          </Box>

          {/* Subtle captions under the featured shelf */}
          {stagedBooks.length > 0 && (
            <SimpleGrid columns={3} spacing={{ base: 3, md: 5 }} mt={1}>
              {stagedBooks.map((book) => (
                <Box
                  key={`caption-${book.id}`}
                  textAlign="center"
                  cursor="pointer"
                  onClick={() => openPreview(book)}
                >
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.display}
                    fontSize={{ base: "xs", md: "sm" }}
                    fontWeight={600}
                    color={EDITORIAL_TOKENS.colors.ink}
                    noOfLines={1}
                  >
                    {book.title}
                  </Text>
                  <Text
                    fontSize="11px"
                    color={EDITORIAL_TOKENS.colors.inkMuted}
                    noOfLines={1}
                  >
                    {book.authors[0]}
                  </Text>
                </Box>
              ))}
            </SimpleGrid>
          )}
        </Box>
      </SimpleGrid>
    </Box>
  );
}

export default EditorialHero;
