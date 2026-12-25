import React, { useRef } from "react";
import NextLink from "next/link";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  IconButton,
  Text,
} from "@chakra-ui/react";
import { FiArrowRight, FiChevronLeft, FiChevronRight } from "react-icons/fi";
import type { Book } from "../../lib/googleBooks";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookCard, BookCardSkeleton } from "../BookUI/BookCard";

export interface BookCarouselProps {
  id?: string;
  title: string;
  subtitle?: string;
  books: Book[];
  seeAllHref?: string;
  loading?: boolean;
  showRanks?: boolean;
}

export function BookCarousel({
  id,
  title,
  subtitle,
  books,
  seeAllHref,
  loading = false,
  showRanks = false,
}: BookCarouselProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 540, behavior: "smooth" });
  };

  if (!loading && books.length === 0) {
    return null;
  }

  return (
    <Box as="section" id={id}>
      <Flex
        align={{ base: "flex-start", sm: "flex-end" }}
        justify="space-between"
        gap={3}
        mb={4}
      >
        <Box>
          <Heading
            as="h2"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize={{ base: "xl", md: "2xl" }}
            color={EDITORIAL_TOKENS.colors.ink}
          >
            {title}
          </Heading>
          {subtitle && (
            <Text fontSize="sm" color={EDITORIAL_TOKENS.colors.inkMuted} mt={0.5}>
              {subtitle}
            </Text>
          )}
        </Box>

        <HStack spacing={2}>
          <HStack spacing={1} display={{ base: "none", md: "flex" }}>
            <IconButton
              aria-label={`Scroll ${title} left`}
              size="xs"
              isRound
              variant="editorialOutline"
              icon={<Icon as={FiChevronLeft} boxSize={3.5} />}
              onClick={() => scrollByAmount(-1)}
            />
            <IconButton
              aria-label={`Scroll ${title} right`}
              size="xs"
              isRound
              variant="editorialOutline"
              icon={<Icon as={FiChevronRight} boxSize={3.5} />}
              onClick={() => scrollByAmount(1)}
            />
          </HStack>

          {seeAllHref && (
            <Button
              as={NextLink}
              href={seeAllHref}
              size="xs"
              variant="ghost"
              color={EDITORIAL_TOKENS.colors.accent}
              fontWeight={600}
              rightIcon={<Icon as={FiArrowRight} boxSize={3.5} />}
              _hover={{ bg: EDITORIAL_TOKENS.colors.accentSoft }}
            >
              See all
            </Button>
          )}
        </HStack>
      </Flex>

      <Flex
        ref={scrollRef}
        gap={{ base: 4, md: 5 }}
        overflowX="auto"
        pb={3}
        className="editorial-scroll"
      >
        {loading
          ? Array.from({ length: 6 }).map((_, idx) => (
              <BookCardSkeleton key={idx} compact />
            ))
          : books.map((book, idx) => (
              <BookCard
                key={book.id}
                book={book}
                matIndex={idx}
                rank={showRanks ? idx + 1 : undefined}
                compact
              />
            ))}
      </Flex>
    </Box>
  );
}

export default BookCarousel;
