import React, { useMemo, useState } from "react";
import NextLink from "next/link";
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  Stack,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { motion } from "framer-motion";
import { FiArrowRight, FiGift, FiRotateCcw } from "react-icons/fi";
import type { Book } from "../../lib/googleBooks";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookCover } from "../BookUI/BookCover";
import { JawaMascot } from "../mascots/JawaMascot";
import { useHydratedReducedMotion } from "../motion/MotionPrimitives";

const MotionBox = motion(Box);

export interface BlindDateCardProps {
  books: Book[];
}

const MOOD_KEYWORDS: Array<{ test: RegExp; tag: string }> = [
  { test: /magic|wizard|dragon|kingdom|realm|fantasy/i, tag: "Spellbound" },
  { test: /space|star|future|galaxy|sci-fi|robot|time/i, tag: "Star-Drifting" },
  { test: /murder|detective|clue|secret|missing|crime|thriller/i, tag: "Razor-Sharp" },
  { test: /love|heart|wedding|romance|summer|kiss/i, tag: "Slow-Burn" },
  { test: /ghost|haunt|dark|shadow|night|gothic/i, tag: "Candlelit" },
  { test: /history|war|empire|century|king|queen/i, tag: "Sweeping" },
  { test: /habit|mind|money|life|psychology|guide/i, tag: "Clarifying" },
  { test: /family|home|small town|friends|memory/i, tag: "Tender" },
  { test: /ocean|island|forest|mountain|journey/i, tag: "Atmospheric" },
];

function deriveBlindDatePitch(book: Book): { tags: string[]; pitch: string } {
  const source = `${book.title} ${book.categories.join(" ")} ${book.description || book.textSnippet || ""}`;
  const tags: string[] = [];

  for (const rule of MOOD_KEYWORDS) {
    if (rule.test.test(source) && !tags.includes(rule.tag)) {
      tags.push(rule.tag);
      if (tags.length >= 3) break;
    }
  }
  const fallbacks = ["Page-Turner", "Unexpected", "Late-Night"];
  for (const f of fallbacks) {
    if (tags.length >= 3) break;
    if (!tags.includes(f)) tags.push(f);
  }

  const pageCue =
    book.pageCount && book.pageCount < 260
      ? "A crisp, weekend-sized escape"
      : book.pageCount && book.pageCount > 450
      ? "A deep, sprawling world to lose yourself in"
      : "A balanced read with steady pull";
  const genreCue = book.categories[0]
    ? `in ${book.categories[0].split(/[/,&]/)[0].trim().toLowerCase()}`
    : "worth judging past the cover";

  return { tags, pitch: `${pageCue} ${genreCue}.` };
}

/**
 * Interactive "Blind Date with a Book" wrapped card for `/explore`.
 * Uses deterministic vibe tags (zero LLM calls) and flips cleanly to reveal
 * the cover and title, respecting `prefers-reduced-motion`.
 */
export function BlindDateCard({ books }: BlindDateCardProps) {
  const reduced = useHydratedReducedMotion();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const book = books.length > 0 ? books[index % books.length] : null;
  const meta = useMemo(() => (book ? deriveBlindDatePitch(book) : null), [book]);

  if (!book || !meta) return null;

  const handleShuffle = () => {
    setRevealed(false);
    setIndex((prev) => (prev + 1) % books.length);
  };

  return (
    <Box
      w="100%"
      minH={{ base: "148px", md: "128px" }}
      bg={revealed ? EDITORIAL_TOKENS.colors.surfaceElevated : EDITORIAL_TOKENS.colors.aubergine}
      color={revealed ? EDITORIAL_TOKENS.colors.ink : "#F7F1F6"}
      border="1px solid"
      borderColor={revealed ? EDITORIAL_TOKENS.colors.border : EDITORIAL_TOKENS.colors.aubergineBorder}
      borderRadius="18px"
      p={{ base: 4, md: 5 }}
      boxShadow={EDITORIAL_TOKENS.shadows.card}
      transition="background-color 0.25s ease, color 0.25s ease"
    >
      <MotionBox
        key={`${book.id}-${revealed ? "open" : "wrapped"}`}
        initial={reduced ? false : { opacity: 0, rotateY: revealed ? -14 : 10, scale: 0.98 }}
        animate={{ opacity: 1, rotateY: 0, scale: 1 }}
        transition={{ duration: reduced ? 0 : 0.3, ease: "easeOut" }}
      >
        <Flex
          direction={{ base: "column", md: "row" }}
          align={{ base: "flex-start", md: "center" }}
          justify="space-between"
          gap={5}
        >
          {/* Left: Blurred/Wrapped Cover or Revealed Cover */}
          <HStack spacing={4} align="center" flex={1} minW={0}>
            <Box position="relative" flexShrink={0}>
              <Box
                borderRadius="10px"
                overflow="hidden"
                filter={revealed ? "none" : "blur(10px) saturate(0.7)"}
                opacity={revealed ? 1 : 0.55}
                transition={reduced ? "none" : "filter 0.3s ease, opacity 0.3s ease"}
              >
                <BookCover
                  src={book.coverUrl}
                  fallbackSrc={book.openLibraryCoverUrl}
                  isbn13={book.isbn13}
                  isbn10={book.isbn10}
                  title={book.title}
                  authors={book.authors}
                  size="sm"
                  interactive={false}
                />
              </Box>
              {!revealed && (
                <Flex
                  position="absolute"
                  inset={0}
                  align="center"
                  justify="center"
                  bg="rgba(38, 28, 41, 0.52)"
                  borderRadius="10px"
                >
                  <JawaMascot mood="excited" size={44} showBadge={false} />
                </Flex>
              )}
            </Box>

            <Stack spacing={1.5} minW={0}>
              <HStack spacing={2} flexWrap="wrap">
                <Badge
                  bg={revealed ? EDITORIAL_TOKENS.colors.accentSoft : "#E0A679"}
                  color={revealed ? EDITORIAL_TOKENS.colors.accent : "#211A23"}
                  borderRadius="full"
                  px={2.5}
                  py={0.5}
                  fontSize="10px"
                  fontWeight={700}
                  textTransform="none"
                >
                  <Icon as={FiGift} mr={1} boxSize={2.5} />
                  Blind Date with a Book
                </Badge>
              </HStack>

              {revealed ? (
                <>
                  <Heading
                    as="h3"
                    fontFamily={EDITORIAL_TOKENS.fonts.display}
                    fontSize={{ base: "lg", md: "xl" }}
                    noOfLines={2}
                  >
                    {book.title}
                  </Heading>
                  <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
                    {book.authors.join(", ") || "Unknown author"}
                  </Text>
                </>
              ) : (
                <>
                  <Wrap spacing={1.5}>
                    {meta.tags.map((tag) => (
                      <WrapItem key={tag}>
                        <Badge
                          px={2.5}
                          py={0.5}
                          borderRadius="full"
                          fontSize="11px"
                          textTransform="none"
                          bg="rgba(247, 241, 246, 0.14)"
                          color="#F7F1F6"
                          border="1px solid rgba(247, 241, 246, 0.22)"
                        >
                          {tag}
                        </Badge>
                      </WrapItem>
                    ))}
                  </Wrap>
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.serif}
                    fontSize="sm"
                    color="#E4CFE0"
                  >
                    &ldquo;{meta.pitch}&rdquo;
                  </Text>
                </>
              )}
            </Stack>
          </HStack>

          {/* Right: Actions */}
          <HStack spacing={2} flexShrink={0} flexWrap="wrap">
            {!revealed ? (
              <Button
                size="sm"
                borderRadius="full"
                bg="#FAF6F2"
                color="#211A23"
                _hover={{ bg: "#F2E6EF" }}
                onClick={() => setRevealed(true)}
              >
                Unwrap Book
              </Button>
            ) : (
              <Button
                as={NextLink}
                href={`/books/details/${encodeURIComponent(book.id)}`}
                size="sm"
                variant="editorial"
                rightIcon={<Icon as={FiArrowRight} boxSize={3.5} />}
              >
                View Details
              </Button>
            )}
            <Button
              size="sm"
              borderRadius="full"
              variant="ghost"
              color={revealed ? EDITORIAL_TOKENS.colors.inkMuted : "#C4B4C9"}
              _hover={{
                bg: revealed
                  ? EDITORIAL_TOKENS.colors.surface
                  : "rgba(255,255,255,0.1)",
              }}
              leftIcon={<Icon as={FiRotateCcw} boxSize={3.5} />}
              onClick={handleShuffle}
            >
              Another
            </Button>
          </HStack>
        </Flex>
      </MotionBox>
    </Box>
  );
}

export default BlindDateCard;
