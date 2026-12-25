import React, { useState } from "react";
import NextLink from "next/link";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  NumberInput,
  NumberInputField,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  Progress,
  Text,
} from "@chakra-ui/react";
import { FiArrowRight, FiPlus } from "react-icons/fi";
import { useReaderStore } from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookCover } from "../BookUI/BookCover";
import { BookifyOwl } from "../mascots/BookifyOwl";
import { FloatingIllustration } from "../motion/MotionPrimitives";
import { useEditorialToast } from "../ui/ToastProvider";

/**
 * Compact Currently Reading companion card displaying active book progress,
 * finish-date estimate, and inline "Update Page" control.
 */
export function CurrentlyReadingCard() {
  const {
    isAuthenticated,
    getBooksByShelf,
    getBookProgress,
    updateProgress,
    markTodayRead,
  } = useReaderStore();
  const toast = useEditorialToast();

  const readingEntries = getBooksByShelf("reading");
  const activeEntry = readingEntries[0] ?? null;
  const progress = activeEntry ? getBookProgress(activeEntry.book.id) : null;

  const [draftPage, setDraftPage] = useState<string>("");

  if (!activeEntry) {
    return (
      <Flex
        bg={EDITORIAL_TOKENS.colors.surfaceElevated}
        border="1px solid"
        borderColor={EDITORIAL_TOKENS.colors.border}
        borderRadius="16px"
        p={{ base: 5, md: 6 }}
        boxShadow={EDITORIAL_TOKENS.shadows.card}
        h="100%"
        direction="column"
        justify="space-between"
        gap={4}
      >
        <Flex align="center" justify="space-between" gap={4}>
          <Box flex={1}>
            <Heading
              as="h3"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize="xl"
              color={EDITORIAL_TOKENS.colors.ink}
            >
              Your Nightstand is Open
            </Heading>
            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.serif}
              fontSize="sm"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              mt={1.5}
              lineHeight="1.65"
            >
              Pick any book and click &ldquo;Start Reading&rdquo; to track
              pages, unlock finish-date estimates, and log quotes.
            </Text>
          </Box>
          <Box display={{ base: "none", sm: "block" }} flexShrink={0}>
            <FloatingIllustration amplitude={4} duration={5.4}>
              <BookifyOwl variant="reading" size={132} />
            </FloatingIllustration>
          </Box>
        </Flex>

        <HStack spacing={2.5} flexWrap="wrap">
          <Button
            as={NextLink}
            href="/explore"
            size="sm"
            variant="editorial"
            rightIcon={<Icon as={FiArrowRight} />}
          >
            Pick a Book
          </Button>
          <Button
            as={NextLink}
            href={isAuthenticated ? "/bookshelves/all" : "/account/login"}
            size="sm"
            variant="editorialOutline"
          >
            {isAuthenticated ? "View Library" : "Sign In to Sync"}
          </Button>
        </HStack>
      </Flex>
    );
  }

  const { book } = activeEntry;
  const currentPage = progress?.currentPage ?? activeEntry.progress.currentPage;
  const totalPages = progress?.totalPages ?? book.pageCount;
  const percentage = progress?.percentage ?? 0;

  const handleSavePage = (onClose: () => void) => {
    const parsed = Number.parseInt(draftPage, 10);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    if (!updateProgress(book.id, parsed, totalPages, book)) {
      onClose();
      return;
    }
    const delta = parsed > currentPage ? parsed - currentPage : undefined;
    markTodayRead(delta);
    toast({
      title: "Progress updated",
      description: `Page ${parsed}${totalPages ? ` of ${totalPages}` : ""} logged.`,
      status: "success",
      duration: 2200,
    });
    onClose();
  };

  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="16px"
      p={{ base: 4, md: 5 }}
      boxShadow={EDITORIAL_TOKENS.shadows.card}
      h="100%"
      display="flex"
      flexDirection="column"
      justifyContent="space-between"
    >
      <Flex gap={4} align="center">
        <Box
          as={NextLink}
          href={`/books/details/${encodeURIComponent(book.id)}`}
          flexShrink={0}
        >
          <BookCover
            src={book.coverUrl}
            fallbackSrc={book.openLibraryCoverUrl}
            isbn13={book.isbn13}
            isbn10={book.isbn10}
            title={book.title}
            authors={book.authors}
            size="xs"
            width="76px"
          />
        </Box>

        <Box flex={1} minW={0}>
          <Flex align="center" justify="space-between" gap={2} mb={1}>
            <Text
              fontSize="11px"
              fontWeight={600}
              color={EDITORIAL_TOKENS.colors.accent}
            >
              Currently Reading
            </Text>
            {progress?.formattedFinishDate && (
              <Text fontSize="11px" color={EDITORIAL_TOKENS.colors.inkMuted}>
                Est. finish{" "}
                <Text
                  as="span"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.ink}
                >
                  {progress.formattedFinishDate}
                </Text>
              </Text>
            )}
          </Flex>

          <Text
            as={NextLink}
            href={`/books/details/${encodeURIComponent(book.id)}`}
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize="lg"
            fontWeight={600}
            color={EDITORIAL_TOKENS.colors.ink}
            noOfLines={1}
            _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
          >
            {book.title}
          </Text>

          <Text
            fontSize="xs"
            color={EDITORIAL_TOKENS.colors.inkMuted}
            noOfLines={1}
          >
            {book.authors.join(", ")}
          </Text>

          {/* Progress Bar */}
          <Box mt={3}>
            <Flex justify="space-between" fontSize="xs" mb={1.5}>
              <Text fontWeight={600} color={EDITORIAL_TOKENS.colors.accent}>
                {currentPage.toLocaleString()}
                {totalPages
                  ? ` / ${totalPages.toLocaleString()} pages`
                  : " pages read"}
              </Text>
              {totalPages && (
                <Text fontWeight={600} color={EDITORIAL_TOKENS.colors.inkMuted}>
                  {percentage}%
                </Text>
              )}
            </Flex>
            <Progress
              value={totalPages ? percentage : currentPage > 0 ? 15 : 0}
              size="xs"
              borderRadius="full"
              bg={EDITORIAL_TOKENS.colors.surface}
              sx={{
                "& > div": {
                  backgroundColor: EDITORIAL_TOKENS.colors.accent,
                },
              }}
            />
          </Box>
        </Box>
      </Flex>

      <Flex
        align="center"
        justify="space-between"
        mt={4}
        pt={3}
        borderTop="1px solid"
        borderColor={EDITORIAL_TOKENS.colors.border}
      >
        <Button
          as={NextLink}
          href={`/books/details/${encodeURIComponent(book.id)}`}
          size="xs"
          variant="ghost"
          color={EDITORIAL_TOKENS.colors.inkMuted}
          _hover={{ color: EDITORIAL_TOKENS.colors.ink }}
          rightIcon={<Icon as={FiArrowRight} boxSize={3} />}
        >
          Open Notes &amp; Details
        </Button>

        <Popover
          placement="top-end"
          onOpen={() => setDraftPage(String(currentPage))}
        >
          {({ onClose }) => (
            <>
              <PopoverTrigger>
                <Button
                  size="xs"
                  variant="editorialSoft"
                  leftIcon={<Icon as={FiPlus} boxSize={3} />}
                >
                  Update Page
                </Button>
              </PopoverTrigger>
              <PopoverContent
                bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                borderColor={EDITORIAL_TOKENS.colors.border}
                boxShadow={EDITORIAL_TOKENS.shadows.card}
                w="220px"
              >
                <PopoverArrow bg={EDITORIAL_TOKENS.colors.surfaceElevated} />
                <PopoverBody p={3.5}>
                  <Text fontSize="xs" fontWeight={600} mb={2}>
                    Current Page{totalPages ? ` (of ${totalPages})` : ""}
                  </Text>
                  <NumberInput
                    size="sm"
                    min={0}
                    max={totalPages ?? 9999}
                    value={draftPage}
                    onChange={(val) => setDraftPage(val)}
                    mb={2.5}
                  >
                    <NumberInputField borderRadius="md" />
                  </NumberInput>
                  <Button
                    size="xs"
                    w="100%"
                    variant="editorial"
                    onClick={() => handleSavePage(onClose)}
                  >
                    Save Progress
                  </Button>
                </PopoverBody>
              </PopoverContent>
            </>
          )}
        </Popover>
      </Flex>
    </Box>
  );
}

export default CurrentlyReadingCard;
