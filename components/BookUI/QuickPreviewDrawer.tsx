import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/router";
import {
  Box,
  Button,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  Heading,
  HStack,
  Icon,
  IconButton,
  SimpleGrid,
  Stack,
  Text,
  Tooltip,
  useBreakpointValue,
} from "@chakra-ui/react";
import {
  FiArrowRight,
  FiBookOpen,
  FiBookmark,
  FiCheck,
  FiExternalLink,
  FiHeart,
  FiStar,
  FiX,
} from "react-icons/fi";
import {
  formatPublishedDate,
  formatReadingTime,
  parseFormattedDescription,
  type Book,
} from "../../lib/googleBooks";
import { useReaderStore } from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookCover } from "./BookCover";
import { BookQuickActions } from "./BookQuickActions";
import JawaMatchCard from "../BookDetails/JawaMatchCard";
import { useEditorialToast } from "../ui/ToastProvider";
import { trackPreviewOpen } from "../../lib/activityTracker";

export interface QuickPreviewDrawerProps {
  book: Book | null;
  isOpen: boolean;
  onClose: () => void;
}

const DESCRIPTION_TRUNCATE_LIMIT = 360;

/**
 * Responsive slide-over inspector: right-hand panel on desktop, bottom sheet on mobile.
 */
export function QuickPreviewDrawer({
  book,
  isOpen,
  onClose,
}: QuickPreviewDrawerProps) {
  const router = useRouter();
  const toast = useEditorialToast();
  const { addToShelf, getShelfForBook, toggleFavourite, isFavourite } =
    useReaderStore();
  const [expandedDesc, setExpandedDesc] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const placement =
    useBreakpointValue<"right" | "bottom">({
      base: "bottom",
      md: "right",
    }) ?? "right";

  const isMobileSheet = placement === "bottom";

  useEffect(() => {
    setExpandedDesc(false);
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [book?.id, isOpen]);

  if (!book) {
    return null;
  }

  const activeShelf = getShelfForBook(book.id);
  const favourited = isFavourite(book.id);
  const readingTime = formatReadingTime(book.estimatedReadingMinutes);
  const canReadSample =
    book.access.viewability !== "NO_PAGES" &&
    Boolean(book.access.webReaderLink || book.previewLink);
  const sampleLink = canReadSample
    ? book.access.webReaderLink || book.previewLink
    : null;
  const description = book.description || book.textSnippet || "";
  const fullDesc = parseFormattedDescription(description);
  const displayedDesc = expandedDesc
    ? fullDesc
    : parseFormattedDescription(description, DESCRIPTION_TRUNCATE_LIMIT);
  const isLongDescription =
    !expandedDesc && displayedDesc.truncated
      ? true
      : fullDesc.segments.reduce((sum, seg) => sum + seg.text.length, 0) >
        DESCRIPTION_TRUNCATE_LIMIT;

  const formattedDate = formatPublishedDate(book.publishedDate);

  const specLine = [
    book.pageCount ? `${book.pageCount.toLocaleString("en-US")} pages` : null,
    readingTime ? `~${readingTime} read` : null,
    book.categories.length > 0 ? book.categories.slice(0, 2).join(", ") : null,
  ].filter(Boolean);

  const handleShelve = (shelf: "reading" | "want-to-read") => {
    if (!addToShelf(book, shelf)) return;
    toast({
      title:
        shelf === "reading"
          ? "Added to Currently Reading"
          : "Saved to Want to Read",
      description: book.title,
      status: "success",
      duration: 2400,
    });
  };

  const handleFavourite = () => {
    const added = toggleFavourite(book);
    if (added === null) return;
    toast({
      title: added ? "Added to Favourites" : "Removed from Favourites",
      description: book.title,
      status: added ? "success" : "info",
      duration: 2200,
    });
  };

  const handleViewFullDetails = () => {
    onClose();
    router.push(`/books/details/${encodeURIComponent(book.id)}`);
  };

  const shelfLabel =
    activeShelf === "reading"
      ? "Reading"
      : activeShelf === "want-to-read"
      ? "Want to Read"
      : activeShelf === "finished"
      ? "Finished"
      : null;

  return (
    <Drawer
      isOpen={isOpen}
      placement={placement}
      onClose={onClose}
      size={isMobileSheet ? "full" : "md"}
    >
      <DrawerOverlay />
      <DrawerContent
        bg={EDITORIAL_TOKENS.colors.canvas}
        color={EDITORIAL_TOKENS.colors.ink}
        maxH={isMobileSheet ? "88vh" : "100vh"}
        borderTopRadius={isMobileSheet ? "22px" : "0"}
        borderLeft={
          isMobileSheet ? "none" : `1px solid ${EDITORIAL_TOKENS.colors.border}`
        }
        borderTop={
          isMobileSheet ? `1px solid ${EDITORIAL_TOKENS.colors.border}` : "none"
        }
        boxShadow={EDITORIAL_TOKENS.shadows.drawer}
      >
        {isMobileSheet && (
          <Flex
            justify="center"
            pt={3}
            pb={1}
            flexShrink={0}
            bg={EDITORIAL_TOKENS.colors.canvas}
            borderTopRadius="22px"
          >
            <Box
              w="42px"
              h="4px"
              borderRadius="full"
              bg={EDITORIAL_TOKENS.colors.borderStrong}
            />
          </Flex>
        )}

        <DrawerHeader
          position="sticky"
          top={0}
          zIndex={2}
          flexShrink={0}
          bg={EDITORIAL_TOKENS.colors.canvas}
          pt={isMobileSheet ? 2.5 : 5}
          pb={3}
          px={{ base: 5, md: 6 }}
          borderBottom="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
        >
          <Flex align="center" justify="space-between" gap={2}>
            <HStack spacing={2} minW={0}>
              <Text
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize="md"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.ink}
              >
                Quick Preview
              </Text>
              {shelfLabel && (
                <Text
                  fontSize="xs"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.accent}
                  noOfLines={1}
                >
                  · {shelfLabel}
                </Text>
              )}
            </HStack>

            <HStack spacing={1} flexShrink={0}>
              <Tooltip
                label={favourited ? "Remove Favourite" : "Add to Favourites"}
              >
                <IconButton
                  aria-label="Toggle favourite"
                  size="sm"
                  variant="ghost"
                  isRound
                  color={
                    favourited
                      ? EDITORIAL_TOKENS.colors.accent
                      : EDITORIAL_TOKENS.colors.inkMuted
                  }
                  _hover={{
                    bg: EDITORIAL_TOKENS.colors.accentSoft,
                    color: EDITORIAL_TOKENS.colors.accent,
                  }}
                  icon={
                    <Icon
                      as={FiHeart}
                      boxSize={4}
                      fill={favourited ? EDITORIAL_TOKENS.colors.accent : "none"}
                    />
                  }
                  onClick={handleFavourite}
                />
              </Tooltip>

              <IconButton
                aria-label="Close preview"
                size="sm"
                variant="ghost"
                isRound
                color={EDITORIAL_TOKENS.colors.inkMuted}
                _hover={{
                  bg: EDITORIAL_TOKENS.colors.surface,
                  color: EDITORIAL_TOKENS.colors.ink,
                }}
                icon={<Icon as={FiX} boxSize={4} />}
                onClick={onClose}
              />
            </HStack>
          </Flex>
        </DrawerHeader>

        <DrawerBody
          ref={bodyRef}
          flex={1}
          minH={0}
          px={{ base: 5, md: 6 }}
          pt={{ base: 7, md: 6 }}
          pb={{ base: 7, md: 6 }}
          overflowY="auto"
          overscrollBehavior="contain"
          scrollPaddingTop={{ base: "28px", md: "24px" }}
          sx={{ WebkitOverflowScrolling: "touch" }}
        >
          {/* Staged Cover & Editorial Header */}
          <Flex gap={5} align="flex-start">
            <BookCover
              src={book.coverUrl ?? book.thumbnailUrl}
              fallbackSrc={book.openLibraryCoverUrl}
              isbn13={book.isbn13}
              isbn10={book.isbn10}
              title={book.title}
              authors={book.authors}
              size="sm"
              interactive={false}
            />

            <Stack spacing={1.5} flex={1} minW={0}>
              <Heading
                as="h2"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize={{ base: "lg", md: "xl" }}
                lineHeight="1.22"
                color={EDITORIAL_TOKENS.colors.ink}
              >
                {book.title}
              </Heading>

              {book.subtitle && (
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.serif}
                  fontStyle="italic"
                  fontSize="xs"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  noOfLines={2}
                >
                  {book.subtitle}
                </Text>
              )}

              <Text
                fontSize="sm"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.accent}
                pt={0.5}
              >
                {book.authors.length > 0
                  ? book.authors.join(", ")
                  : "Editorial Edition"}
              </Text>

              {(book.publisher || formattedDate) && (
                <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
                  {[book.publisher, formattedDate].filter(Boolean).join(" · ")}
                </Text>
              )}

              {book.averageRating !== null && (
                <HStack spacing={1.5} pt={1}>
                  <Icon
                    as={FiStar}
                    color={EDITORIAL_TOKENS.colors.ochre}
                    fill={EDITORIAL_TOKENS.colors.ochre}
                    boxSize={3.5}
                  />
                  <Text fontSize="sm" fontWeight={600}>
                    {book.averageRating.toFixed(1)}
                  </Text>
                  {book.ratingsCount !== null && (
                    <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
                      ({book.ratingsCount.toLocaleString()} ratings)
                    </Text>
                  )}
                </HStack>
              )}
            </Stack>
          </Flex>

          {/* Clean Hairline Specification Strip (No Boxed Mini-Cards or Pill Wall) */}
          {specLine.length > 0 && (
            <Box
              mt={5}
              py={3}
              borderTop="1px solid"
              borderBottom="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
            >
              <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
                {specLine.join(" · ")}
              </Text>
            </Box>
          )}

          {/* Literata Synopsis */}
          <Box mt={5}>
            {displayedDesc.segments.length > 0 ? (
              <>
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.serif}
                  fontSize="15px"
                  lineHeight="1.8"
                  color={EDITORIAL_TOKENS.colors.ink}
                  whiteSpace="pre-line"
                >
                  {displayedDesc.segments.map((seg, idx) => {
                    if (seg.bold && seg.italic) {
                      return (
                        <strong key={idx}>
                          <em>{seg.text}</em>
                        </strong>
                      );
                    }
                    if (seg.bold) {
                      return <strong key={idx}>{seg.text}</strong>;
                    }
                    if (seg.italic) {
                      return <em key={idx}>{seg.text}</em>;
                    }
                    return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
                  })}
                </Text>
                {isLongDescription && (
                  <Button
                    variant="link"
                    size="sm"
                    mt={2.5}
                    color={EDITORIAL_TOKENS.colors.accent}
                    fontWeight={600}
                    onClick={() => setExpandedDesc((prev) => !prev)}
                  >
                    {expandedDesc ? "Show less" : "Read more"}
                  </Button>
                )}
              </>
            ) : (
              <Text
                fontFamily={EDITORIAL_TOKENS.fonts.serif}
                fontSize="sm"
                fontStyle="italic"
                color={EDITORIAL_TOKENS.colors.inkMuted}
              >
                Open full details to view edition metadata and Jawa AI literary
                notes.
              </Text>
            )}
          </Box>

          {/* Compact Why You'll Like This match */}
          <JawaMatchCard book={book} compact />
        </DrawerBody>

        <DrawerFooter
          flexShrink={0}
          px={{ base: 5, md: 6 }}
          py={4}
          bg={EDITORIAL_TOKENS.colors.surfaceElevated}
          borderTop="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
          flexDirection="column"
          gap={2.5}
        >
          <Flex w="100%" align="center" justify="space-between">
            <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
              Quick Actions
            </Text>
            <BookQuickActions book={book} alwaysVisible variant="inline" />
          </Flex>
          <SimpleGrid columns={2} spacing={2.5} w="100%">
            <Button
              variant="editorial"
              size="md"
              leftIcon={
                <Icon as={activeShelf === "reading" ? FiCheck : FiBookOpen} />
              }
              onClick={() => handleShelve("reading")}
            >
              {activeShelf === "reading" ? "Reading" : "Start Reading"}
            </Button>

            <Button
              variant={
                activeShelf === "want-to-read"
                  ? "editorialSoft"
                  : "editorialOutline"
              }
              size="md"
              leftIcon={
                <Icon
                  as={activeShelf === "want-to-read" ? FiCheck : FiBookmark}
                />
              }
              onClick={() => handleShelve("want-to-read")}
            >
              {activeShelf === "want-to-read" ? "Saved" : "Want to Read"}
            </Button>
          </SimpleGrid>

          <SimpleGrid columns={sampleLink ? 2 : 1} spacing={2.5} w="100%">
            <Button
              variant="editorialOutline"
              size="sm"
              rightIcon={<Icon as={FiArrowRight} />}
              onClick={handleViewFullDetails}
            >
              View Full Details
            </Button>

            {sampleLink && (
              <Button
                as="a"
                href={sampleLink}
                target="_blank"
                rel="noopener noreferrer"
                variant="editorialOutline"
                size="sm"
                rightIcon={<Icon as={FiExternalLink} />}
              >
                Read Free Sample
              </Button>
            )}
          </SimpleGrid>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

interface QuickPreviewContextValue {
  previewBook: Book | null;
  isOpen: boolean;
  openPreview: (book: Book) => void;
  closePreview: () => void;
}

const QuickPreviewContext = createContext<QuickPreviewContextValue | null>(null);

export function QuickPreviewProvider({ children }: { children: ReactNode }) {
  const [previewBook, setPreviewBook] = useState<Book | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openPreview = useCallback((book: Book) => {
    setPreviewBook(book);
    setIsOpen(true);
    trackPreviewOpen(book.categories);
  }, []);

  const closePreview = useCallback(() => {
    setIsOpen(false);
  }, []);

  const value = useMemo<QuickPreviewContextValue>(
    () => ({
      previewBook,
      isOpen,
      openPreview,
      closePreview,
    }),
    [previewBook, isOpen, openPreview, closePreview]
  );

  return (
    <QuickPreviewContext.Provider value={value}>
      {children}
      <QuickPreviewDrawer
        book={previewBook}
        isOpen={isOpen}
        onClose={closePreview}
      />
    </QuickPreviewContext.Provider>
  );
}

export function useQuickPreview(): QuickPreviewContextValue {
  const ctx = useContext(QuickPreviewContext);
  if (!ctx) {
    throw new Error(
      "useQuickPreview must be used within a QuickPreviewProvider"
    );
  }
  return ctx;
}

export default QuickPreviewDrawer;
