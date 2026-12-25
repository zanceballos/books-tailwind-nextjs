import React from "react";
import NextLink from "next/link";
import {
  AspectRatio,
  Box,
  Flex,
  HStack,
  Icon,
  IconButton,
  Skeleton,
  SkeletonText,
  Text,
  Tooltip,
} from "@chakra-ui/react";
import { FiBookmark, FiHeart, FiStar } from "react-icons/fi";
import { type Book } from "../../lib/googleBooks";
import { useReaderStore } from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookCover } from "./BookCover";
import { useQuickPreview } from "./QuickPreviewDrawer";
import { useEditorialToast } from "../ui/ToastProvider";

export interface BookCardProps {
  book: Book;
  /** Optional editorial rank number (e.g., #01 on Trending) */
  rank?: number;
  /** Index used to cycle soft parchment/aubergine mat tints */
  matIndex?: number;
  /** Optional custom click handler; defaults to opening QuickPreviewDrawer */
  onPreview?: (book: Book) => void;
  /** Compact mode for tighter horizontal shelves */
  compact?: boolean;
}

/**
 * Tactile editorial book card with 2:3 BookCover staged on a warm mat,
 * clean Fraunces title, author, subtle rating or page count, and hover quick-save.
 */
export function BookCard({
  book,
  rank,
  matIndex = 0,
  onPreview,
  compact = false,
}: BookCardProps) {
  const { openPreview } = useQuickPreview();
  const {
    addToShelf,
    getShelfForBook,
    removeFromShelf,
    toggleFavourite,
    isFavourite,
  } = useReaderStore();
  const toast = useEditorialToast();

  const shelf = getShelfForBook(book.id);
  const favourited = isFavourite(book.id);
  const matColor =
    EDITORIAL_TOKENS.colors.mats[
      Math.abs(matIndex) % EDITORIAL_TOKENS.colors.mats.length
    ];

  const handleOpenPreview = () => {
    if (onPreview) {
      onPreview(book);
    } else {
      openPreview(book);
    }
  };

  const handleQuickBookmark = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (shelf === "want-to-read") {
      if (!removeFromShelf(book.id)) return;
      toast({
        title: "Removed from Want to Read",
        status: "info",
        duration: 2000,
      });
    } else {
      if (!addToShelf(book, "want-to-read")) return;
      toast({
        title: "Saved to Want to Read",
        description: book.title,
        status: "success",
        duration: 2200,
      });
    }
  };

  const handleToggleFav = (e: React.MouseEvent) => {
    e.stopPropagation();
    const added = toggleFavourite(book);
    if (added === null) return;
    toast({
      title: added ? "Added to Favourites" : "Removed from Favourites",
      status: added ? "success" : "info",
      duration: 2000,
    });
  };

  const rankLabel =
    typeof rank === "number" ? `#${String(rank).padStart(2, "0")}` : null;

  return (
    <Box
      role="group"
      w="100%"
      minW={compact ? "172px" : "0"}
      maxW={compact ? "188px" : "none"}
      flexShrink={compact ? 0 : 1}
      display="flex"
      flexDirection="column"
    >
      {/* Warm Mat Stage */}
      <Box
        position="relative"
        bg={matColor}
        borderRadius="14px"
        px={compact ? 4 : 5}
        pt={compact ? 4 : 5}
        pb={compact ? 4 : 5}
        border="1px solid"
        borderColor={EDITORIAL_TOKENS.colors.borderSubtle}
        cursor="pointer"
        onClick={handleOpenPreview}
        transition="background-color 0.2s ease, border-color 0.2s ease"
        _groupHover={{
          borderColor: EDITORIAL_TOKENS.colors.borderStrong,
        }}
      >
        {/* Quick Actions on Hover */}
        <HStack
          position="absolute"
          top={2.5}
          right={2.5}
          zIndex={2}
          spacing={1}
          opacity={shelf || favourited ? 1 : 0}
          _groupHover={{ opacity: 1 }}
          transition="opacity 0.18s ease"
        >
          <Tooltip
            label={favourited ? "Remove Favourite" : "Favourite"}
            hasArrow
          >
            <IconButton
              aria-label="Toggle favourite"
              size="xs"
              isRound
              bg={EDITORIAL_TOKENS.colors.cardBtnBg}
              color={
                favourited
                  ? EDITORIAL_TOKENS.colors.accent
                  : EDITORIAL_TOKENS.colors.inkMuted
              }
              border="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
              _hover={{
                bg: EDITORIAL_TOKENS.colors.cardBtnHover,
                color: EDITORIAL_TOKENS.colors.accent,
              }}
              icon={
                <Icon
                  as={FiHeart}
                  boxSize={3}
                  fill={favourited ? EDITORIAL_TOKENS.colors.accent : "none"}
                />
              }
              onClick={handleToggleFav}
            />
          </Tooltip>

          <Tooltip
            label={
              shelf === "want-to-read"
                ? "Saved on Want to Read"
                : "Save to Want to Read"
            }
            hasArrow
          >
            <IconButton
              aria-label="Save to shelf"
              size="xs"
              isRound
              bg={EDITORIAL_TOKENS.colors.cardBtnBg}
              color={
                shelf
                  ? EDITORIAL_TOKENS.colors.accent
                  : EDITORIAL_TOKENS.colors.inkMuted
              }
              border="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
              _hover={{
                bg: EDITORIAL_TOKENS.colors.cardBtnHover,
                color: EDITORIAL_TOKENS.colors.accent,
              }}
              icon={
                <Icon
                  as={FiBookmark}
                  boxSize={3}
                  fill={shelf ? EDITORIAL_TOKENS.colors.accent : "none"}
                />
              }
              onClick={handleQuickBookmark}
            />
          </Tooltip>
        </HStack>

        <Flex justify="center" align="center">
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
      </Box>

      {/* Minimal Editorial Metadata */}
      <Box pt={3} px={0.5} flex={1} display="flex" flexDirection="column">
        <Text
          as={NextLink}
          href={`/books/details/${encodeURIComponent(book.id)}`}
          fontFamily={EDITORIAL_TOKENS.fonts.display}
          fontWeight={600}
          fontSize={compact ? "sm" : "15px"}
          lineHeight="1.32"
          color={EDITORIAL_TOKENS.colors.ink}
          noOfLines={2}
          _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
          transition="color 0.15s ease"
        >
          {rankLabel && (
            <Text
              as="span"
              color={EDITORIAL_TOKENS.colors.accent}
              fontWeight={600}
              mr={1.5}
              fontSize="xs"
            >
              {rankLabel}
            </Text>
          )}
          {book.title}
        </Text>

        <Text
          fontSize="xs"
          color={EDITORIAL_TOKENS.colors.inkMuted}
          noOfLines={1}
          mt={1}
        >
          {book.authors.length > 0 ? book.authors.join(", ") : "Editorial Edition"}
        </Text>

        <HStack
          spacing={1.5}
          mt={1.5}
          fontSize="11px"
          color={EDITORIAL_TOKENS.colors.inkMuted}
          fontWeight={500}
        >
          {book.averageRating !== null ? (
            <HStack spacing={1}>
              <Icon
                as={FiStar}
                boxSize={3}
                color={EDITORIAL_TOKENS.colors.ochre}
                fill={EDITORIAL_TOKENS.colors.ochre}
              />
              <Text color={EDITORIAL_TOKENS.colors.ink} fontWeight={600}>
                {book.averageRating.toFixed(1)}
              </Text>
            </HStack>
          ) : book.pageCount !== null ? (
            <Text>{book.pageCount.toLocaleString("en-US")} pp</Text>
          ) : null}
        </HStack>
      </Box>
    </Box>
  );
}

/**
 * Theme-aware skeleton matching BookCard's exact 2:3 proportions.
 */
export function BookCardSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <Box
      w="100%"
      minW={compact ? "172px" : "0"}
      maxW={compact ? "188px" : "none"}
      flexShrink={compact ? 0 : 1}
    >
      <Box
        bg={EDITORIAL_TOKENS.colors.surface}
        borderRadius="14px"
        p={compact ? 4 : 5}
        border="1px solid"
        borderColor={EDITORIAL_TOKENS.colors.border}
      >
        <AspectRatio ratio={2 / 3} w="100%">
          <Skeleton
            borderRadius="6px"
            startColor={EDITORIAL_TOKENS.colors.skeletonStart}
            endColor={EDITORIAL_TOKENS.colors.skeletonEnd}
          />
        </AspectRatio>
      </Box>
      <Box pt={3} px={0.5}>
        <SkeletonText
          noOfLines={2}
          spacing={2}
          skeletonHeight={3}
          startColor={EDITORIAL_TOKENS.colors.skeletonStart}
          endColor={EDITORIAL_TOKENS.colors.skeletonEnd}
        />
        <Skeleton
          mt={2.5}
          h="10px"
          w="55%"
          borderRadius="full"
          startColor={EDITORIAL_TOKENS.colors.skeletonStart}
          endColor={EDITORIAL_TOKENS.colors.skeletonEnd}
        />
      </Box>
    </Box>
  );
}

export default BookCard;
