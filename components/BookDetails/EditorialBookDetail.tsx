import React, { useMemo, useState } from "react";
import NextLink from "next/link";
import {
  Box,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  Button,
  Divider,
  Flex,
  Heading,
  HStack,
  Icon,
  IconButton,
  SimpleGrid,
  Stack,
  Text,
  Tooltip,
  useClipboard,
  useDisclosure,
} from "@chakra-ui/react";
import {
  FiBookOpen,
  FiBookmark,
  FiCheck,
  FiChevronRight,
  FiCopy,
  FiExternalLink,
  FiHeart,
  FiLayers,
  FiStar,
} from "react-icons/fi";
import {
  formatAudienceRating,
  formatLanguageName,
  formatPublishedDate,
  formatReadingTime,
  type Book,
  type RawGoogleVolume,
} from "../../lib/googleBooks";
import { rankRecommendations } from "../../lib/recommendations";
import { matchGenresForCategories } from "../../lib/genres";
import { useReaderStore, type ShelfType } from "../../hooks/useReaderStore";
import { useAuth } from "../../service/AuthService";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookCover } from "../BookUI/BookCover";
import BookCarousel from "../Home/BookCarousel";
import JawaInsightsCard from "./JawaInsightsCard";
import JawaMatchCard from "./JawaMatchCard";
import JawaCharactersCard from "./JawaCharactersCard";
import ReadingTrackerNotes from "./ReadingTrackerNotes";
import AddToShelveModal from "./AddToShelveModal";
import { useEditorialToast } from "../ui/ToastProvider";

export interface EditorialBookDetailProps {
  book: Book;
  rawBook?: RawGoogleVolume | null;
  similarBooks: Book[];
}

const DESCRIPTION_PREVIEW_CHARS = 520;

export function EditorialBookDetail({
  book,
  rawBook,
  similarBooks,
}: EditorialBookDetailProps) {
  const {
    addToShelf,
    getShelfForBook,
    toggleFavourite,
    isFavourite,
    getBooksByShelf,
    getFavourites,
  } = useReaderStore();

  const rankedSimilarBooks = useMemo(() => {
    const reading = getBooksByShelf("reading").map((e) => e.book);
    const want = getBooksByShelf("want-to-read").map((e) => e.book);
    const finished = getBooksByShelf("finished").map((e) => e.book);
    const favs = getFavourites();
    const shelvedIds = new Set<string>([
      ...reading.map((b) => b.id),
      ...want.map((b) => b.id),
      ...finished.map((b) => b.id),
      ...favs.map((b) => b.id),
    ]);
    return rankRecommendations(similarBooks, {
      currentBook: book,
      shelvedIds,
      favouriteSnapshots: favs,
      finishedSnapshots: finished,
      readingSnapshots: reading,
      limit: 10,
      maxPerAuthor: 2,
    });
  }, [book, similarBooks, getBooksByShelf, getFavourites]);
  const { currentUser } = useAuth();
  const toast = useEditorialToast();
  const [expandedDesc, setExpandedDesc] = useState(false);

  const {
    isOpen: isCloudShelfOpen,
    onOpen: onCloudShelfOpen,
    onClose: onCloudShelfClose,
  } = useDisclosure();

  const isbnDisplay = book.isbn13 || book.isbn10 || "";
  const { hasCopied, onCopy } = useClipboard(isbnDisplay);

  const activeShelf = getShelfForBook(book.id);
  const favourited = isFavourite(book.id);

  const readingTime = formatReadingTime(book.estimatedReadingMinutes);
  const formattedDate = formatPublishedDate(book.publishedDate);
  const languageLabel = formatLanguageName(book.language);
  const audienceLabel = formatAudienceRating(book.maturityRating);

  const canReadSample =
    book.access.viewability !== "NO_PAGES" &&
    Boolean(book.access.webReaderLink || book.previewLink);
  const sampleLink = canReadSample
    ? book.access.webReaderLink || book.previewLink
    : null;

  const description = book.description || book.textSnippet || "";
  const isLongDesc = description.length > DESCRIPTION_PREVIEW_CHARS;
  const displayedDesc =
    expandedDesc || !isLongDesc
      ? description
      : `${description.slice(0, DESCRIPTION_PREVIEW_CHARS).trimEnd()}…`;

  const handleSelectShelf = (shelf: ShelfType) => {
    if (!addToShelf(book, shelf)) return;
    const labelMap: Record<ShelfType, string> = {
      reading: "Currently Reading",
      "want-to-read": "Want to Read",
      finished: "Finished",
    };
    toast({
      title: `Moved to ${labelMap[shelf]}`,
      description: book.title,
      status: "success",
      duration: 2400,
    });
  };

  const handleToggleFavourite = () => {
    const added = toggleFavourite(book);
    if (added === null) return;
    toast({
      title: added ? "Added to Favourites" : "Removed from Favourites",
      description: book.title,
      status: added ? "success" : "info",
      duration: 2200,
    });
  };

  const handleCopyIsbn = () => {
    onCopy();
    toast({
      title: "ISBN copied",
      description: isbnDisplay,
      status: "info",
      duration: 2000,
    });
  };

  const primaryCategory = book.categories[0] || null;
  const primaryAuthor = book.authors[0] || null;

  // Clean editorial top subtitle line: Category · Published Oct 2026 · Publisher
  const subtitleParts: Array<{ label: string; href?: string }> = [];
  if (primaryCategory) {
    subtitleParts.push({
      label: primaryCategory,
      href: `/explore?subject=${encodeURIComponent(primaryCategory)}`,
    });
  }
  if (formattedDate) {
    subtitleParts.push({ label: `Published ${formattedDate}` });
  }
  if (book.publisher) {
    subtitleParts.push({ label: book.publisher });
  }

  // Clean 2-column typographic colophon / specification rows
  const specRows: Array<{ label: string; value: string; isIsbn?: boolean }> = [];
  if (book.pageCount) {
    specRows.push({
      label: "Pages",
      value: `${book.pageCount.toLocaleString("en-US")} pages`,
    });
  }
  if (readingTime) {
    specRows.push({
      label: "Reading Time",
      value: `About ${readingTime}`,
    });
  }
  if (languageLabel) {
    specRows.push({
      label: "Language",
      value: languageLabel,
    });
  }
  if (book.publisher) {
    specRows.push({
      label: "Publisher",
      value: book.publisher,
    });
  }
  if (formattedDate) {
    specRows.push({
      label: "Published",
      value: formattedDate,
    });
  }
  if (audienceLabel) {
    specRows.push({
      label: "Audience",
      value: audienceLabel,
    });
  }
  if (book.categories.length > 1) {
    specRows.push({
      label: "Subjects",
      value: book.categories.slice(0, 4).join(", "),
    });
  }
  if (isbnDisplay) {
    specRows.push({
      label: book.isbn13 ? "ISBN-13" : "ISBN-10",
      value: isbnDisplay,
      isIsbn: true,
    });
  }

  const matchedGenres = useMemo(
    () => matchGenresForCategories(book.categories),
    [book.categories]
  );

  return (
    <>
      <Stack spacing={9}>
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
          {matchedGenres[0] ? (
            <BreadcrumbItem>
              <BreadcrumbLink
                as={NextLink}
                href={`/genres/${matchedGenres[0].slug}`}
              >
                {matchedGenres[0].label}
              </BreadcrumbLink>
            </BreadcrumbItem>
          ) : (
            primaryCategory && (
              <BreadcrumbItem>
                <BreadcrumbLink
                  as={NextLink}
                  href={`/explore?subject=${encodeURIComponent(primaryCategory)}`}
                >
                  {primaryCategory}
                </BreadcrumbLink>
              </BreadcrumbItem>
            )
          )}
          <BreadcrumbItem isCurrentPage>
            <BreadcrumbLink
              color={EDITORIAL_TOKENS.colors.ink}
              fontWeight={600}
              noOfLines={1}
              maxW="260px"
            >
              {book.title}
            </BreadcrumbLink>
          </BreadcrumbItem>
        </Breadcrumb>

        {/* Main 2-Column Editorial Layout */}
        <Flex
          direction={{ base: "column", lg: "row" }}
          gap={{ base: 8, lg: 12 }}
          align="flex-start"
        >
          {/* Left Sticky Column: Staged 2:3 Cover + Shelf & Sample Actions */}
          <Box
            w={{ base: "100%", lg: "296px" }}
            flexShrink={0}
            position={{ base: "static", lg: "sticky" }}
            top="92px"
          >
            <Box
              bg={EDITORIAL_TOKENS.colors.mats[0]}
              border="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
              borderRadius="20px"
              p={7}
              display="flex"
              justifyContent="center"
            >
              <BookCover
                src={book.coverUrl ?? book.thumbnailUrl}
                fallbackSrc={book.openLibraryCoverUrl}
                isbn13={book.isbn13}
                isbn10={book.isbn10}
                title={book.title}
                authors={book.authors}
                size="lg"
                interactive={false}
              />
            </Box>

            {/* Shelf Status Selector */}
            <Stack spacing={2.5} mt={4}>
              <Button
                variant={activeShelf === "reading" ? "editorial" : "editorialInk"}
                size="md"
                w="100%"
                leftIcon={
                  <Icon as={activeShelf === "reading" ? FiCheck : FiBookOpen} />
                }
                onClick={() => handleSelectShelf("reading")}
              >
                {activeShelf === "reading"
                  ? "Currently Reading"
                  : "Start Reading"}
              </Button>

              <SimpleGrid columns={2} spacing={2}>
                <Button
                  size="sm"
                  variant={
                    activeShelf === "want-to-read"
                      ? "editorialSoft"
                      : "editorialOutline"
                  }
                  leftIcon={
                    <Icon
                      as={activeShelf === "want-to-read" ? FiCheck : FiBookmark}
                      boxSize={3.5}
                    />
                  }
                  onClick={() => handleSelectShelf("want-to-read")}
                >
                  Want to Read
                </Button>

                <Button
                  size="sm"
                  variant={
                    activeShelf === "finished"
                      ? "editorialSoft"
                      : "editorialOutline"
                  }
                  leftIcon={<Icon as={FiCheck} boxSize={3.5} />}
                  onClick={() => handleSelectShelf("finished")}
                >
                  Finished
                </Button>
              </SimpleGrid>

              <HStack spacing={2}>
                <Button
                  size="sm"
                  flex={1}
                  variant={favourited ? "editorialSoft" : "editorialOutline"}
                  leftIcon={
                    <Icon
                      as={FiHeart}
                      boxSize={3.5}
                      fill={
                        favourited ? EDITORIAL_TOKENS.colors.accent : "none"
                      }
                    />
                  }
                  onClick={handleToggleFavourite}
                >
                  {favourited ? "Favourited" : "Favourite"}
                </Button>

                {currentUser && rawBook && (
                  <Tooltip label="Add to custom cloud bookshelf">
                    <IconButton
                      aria-label="Add to cloud bookshelf"
                      size="sm"
                      variant="editorialOutline"
                      icon={<Icon as={FiLayers} boxSize={4} />}
                      onClick={onCloudShelfOpen}
                    />
                  </Tooltip>
                )}
              </HStack>

              {sampleLink && (
                <Button
                  as="a"
                  href={sampleLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="sm"
                  variant="editorialOutline"
                  w="100%"
                  rightIcon={<Icon as={FiExternalLink} boxSize={3.5} />}
                >
                  Read Free Sample
                </Button>
              )}
            </Stack>
          </Box>

          {/* Right Content Column */}
          <Stack spacing={8} flex={1} minW={0}>
            {/* Editorial Title Block */}
            <Box>
              {/* Plain Muted Metadata Subtitle Line (Zero Pill Wrappers) */}
              {subtitleParts.length > 0 && (
                <Text
                  fontSize="sm"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  mb={2.5}
                  lineHeight="1.5"
                >
                  {subtitleParts.map((part, idx) => (
                    <React.Fragment key={`${part.label}-${idx}`}>
                      {idx > 0 && (
                        <Text
                          as="span"
                          mx={2}
                          color={EDITORIAL_TOKENS.colors.inkSubtle}
                        >
                          ·
                        </Text>
                      )}
                      {part.href ? (
                        <Text
                          as={NextLink}
                          href={part.href}
                          _hover={{
                            color: EDITORIAL_TOKENS.colors.accent,
                            textDecoration: "underline",
                          }}
                        >
                          {part.label}
                        </Text>
                      ) : (
                        <Text as="span">{part.label}</Text>
                      )}
                    </React.Fragment>
                  ))}
                </Text>
              )}

              <Heading
                as="h1"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize={{ base: "2xl", md: "4xl" }}
                lineHeight="1.14"
                color={EDITORIAL_TOKENS.colors.ink}
              >
                {book.title}
              </Heading>

              {book.subtitle && (
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.serif}
                  fontStyle="italic"
                  fontSize={{ base: "md", md: "lg" }}
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  mt={2}
                >
                  {book.subtitle}
                </Text>
              )}

              <Flex align="center" gap={3} mt={3.5} flexWrap="wrap">
                {book.authors.length > 0 && (
                  <HStack spacing={1.5} flexWrap="wrap">
                    <Text fontSize="sm" color={EDITORIAL_TOKENS.colors.inkMuted}>
                      by
                    </Text>
                    {book.authors.map((author, idx) => (
                      <React.Fragment key={author}>
                        <Text
                          as={NextLink}
                          href={`/explore?inauthor=${encodeURIComponent(author)}`}
                          fontSize="md"
                          fontWeight={600}
                          color={EDITORIAL_TOKENS.colors.accent}
                          _hover={{ textDecoration: "underline" }}
                        >
                          {author}
                        </Text>
                        {idx < book.authors.length - 1 && (
                          <Text color={EDITORIAL_TOKENS.colors.inkMuted}>,</Text>
                        )}
                      </React.Fragment>
                    ))}
                  </HStack>
                )}

                {book.averageRating !== null && (
                  <>
                    {book.authors.length > 0 && (
                      <Text color={EDITORIAL_TOKENS.colors.inkSubtle}>·</Text>
                    )}
                    <HStack spacing={1.5}>
                      <Icon
                        as={FiStar}
                        boxSize={3.5}
                        color={EDITORIAL_TOKENS.colors.ochre}
                        fill={EDITORIAL_TOKENS.colors.ochre}
                      />
                      <Text
                        fontSize="sm"
                        fontWeight={600}
                        color={EDITORIAL_TOKENS.colors.ink}
                      >
                        {book.averageRating.toFixed(1)}
                      </Text>
                      {book.ratingsCount !== null && (
                        <Text
                          fontSize="xs"
                          color={EDITORIAL_TOKENS.colors.inkMuted}
                        >
                          ({book.ratingsCount.toLocaleString("en-US")} ratings)
                        </Text>
                      )}
                    </HStack>
                  </>
                )}
              </Flex>
            </Box>

            {/* Synopsis in Literata */}
            <Box
              pt={6}
              borderTop="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
            >
              <Heading
                as="h2"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize="xl"
                mb={3}
                color={EDITORIAL_TOKENS.colors.ink}
              >
                Synopsis
              </Heading>

              {displayedDesc ? (
                <>
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.serif}
                    fontSize={{ base: "15px", md: "16px" }}
                    lineHeight="1.85"
                    color={EDITORIAL_TOKENS.colors.ink}
                    whiteSpace="pre-line"
                  >
                    {displayedDesc}
                  </Text>
                  {isLongDesc && (
                    <Button
                      variant="link"
                      size="sm"
                      mt={2.5}
                      color={EDITORIAL_TOKENS.colors.accent}
                      fontWeight={600}
                      onClick={() => setExpandedDesc((prev) => !prev)}
                    >
                      {expandedDesc ? "Show less" : "Read full synopsis"}
                    </Button>
                  )}
                </>
              ) : (
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.serif}
                  fontStyle="italic"
                  fontSize="sm"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                >
                  No publisher synopsis is available for this edition.
                </Text>
              )}
            </Box>

            {/* Editorial Colophon / Specification List (<dl> with hairline dividers) */}
            {specRows.length > 0 && (
              <Box
                pt={6}
                borderTop="1px solid"
                borderColor={EDITORIAL_TOKENS.colors.border}
              >
                <Heading
                  as="h2"
                  fontFamily={EDITORIAL_TOKENS.fonts.display}
                  fontSize="xl"
                  mb={3}
                  color={EDITORIAL_TOKENS.colors.ink}
                >
                  Edition Details
                </Heading>

                <SimpleGrid
                  as="dl"
                  columns={{ base: 1, sm: 2 }}
                  columnGap={10}
                  rowGap={0}
                >
                  {specRows.map((row) => (
                    <Flex
                      key={row.label}
                      align="baseline"
                      justify="space-between"
                      gap={4}
                      py={3}
                      borderBottom="1px solid"
                      borderColor={EDITORIAL_TOKENS.colors.border}
                    >
                      <Text
                        as="dt"
                        fontSize="sm"
                        color={EDITORIAL_TOKENS.colors.inkMuted}
                        flexShrink={0}
                      >
                        {row.label}
                      </Text>

                      <Flex
                        as="dd"
                        align="center"
                        gap={2}
                        justify="flex-end"
                        textAlign="right"
                        minW={0}
                      >
                        <Text
                          fontSize="sm"
                          fontWeight={500}
                          fontFamily={
                            row.isIsbn
                              ? EDITORIAL_TOKENS.fonts.mono
                              : EDITORIAL_TOKENS.fonts.body
                          }
                          color={EDITORIAL_TOKENS.colors.ink}
                        >
                          {row.value}
                        </Text>

                        {row.isIsbn && (
                          <Button
                            size="xs"
                            variant="ghost"
                            color={EDITORIAL_TOKENS.colors.accent}
                            px={1.5}
                            h="22px"
                            minW="auto"
                            leftIcon={
                              <Icon
                                as={hasCopied ? FiCheck : FiCopy}
                                boxSize={3}
                              />
                            }
                            onClick={handleCopyIsbn}
                          >
                            {hasCopied ? "Copied" : "Copy"}
                          </Button>
                        )}
                      </Flex>
                    </Flex>
                  ))}
                </SimpleGrid>
              </Box>
            )}

            {/* Matching Genre Guides */}
            {matchedGenres.length > 0 && (
              <Flex
                align="center"
                wrap="wrap"
                gap={3}
                pt={4}
                borderTop="1px solid"
                borderColor={EDITORIAL_TOKENS.colors.border}
              >
                <Text
                  fontSize="xs"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                >
                  Browse genres
                </Text>
                {matchedGenres.map((genre) => (
                  <Text
                    key={genre.slug}
                    as={NextLink}
                    href={`/genres/${genre.slug}`}
                    fontSize="sm"
                    fontWeight={500}
                    color={EDITORIAL_TOKENS.colors.accent}
                    _hover={{ textDecoration: "underline" }}
                    textUnderlineOffset="3px"
                  >
                    {genre.heading}
                  </Text>
                ))}
              </Flex>
            )}

            {/* Why You'll Like This (mode: "match") */}
            <JawaMatchCard book={book} />

            {/* Jawa AI Literary Insights */}
            <JawaInsightsCard book={book} />

            {/* Bookmark-Gated Character & Relationship Cards (mode: "characters") */}
            <JawaCharactersCard book={book} />

            {/* Personal Reading Tracker & Notes */}
            <ReadingTrackerNotes book={book} />
          </Stack>
        </Flex>

        {/* More by Author / Similar Books Carousel */}
        {rankedSimilarBooks.length > 0 && (
          <Box pt={4}>
            <Divider borderColor={EDITORIAL_TOKENS.colors.border} mb={8} />
            <BookCarousel
              title={
                primaryAuthor
                  ? `More from ${primaryAuthor} & Similar Reads`
                  : "Similar Editions"
              }
              books={rankedSimilarBooks}
              seeAllHref={
                primaryAuthor
                  ? `/explore?inauthor=${encodeURIComponent(primaryAuthor)}`
                  : matchedGenres[0]
                  ? `/genres/${matchedGenres[0].slug}`
                  : primaryCategory
                  ? `/explore?subject=${encodeURIComponent(primaryCategory)}`
                  : "/explore"
              }
            />
          </Box>
        )}
      </Stack>

      {/* Optional Firebase Cloud Bookshelf Modal when signed in */}
      {currentUser && rawBook && (
        <AddToShelveModal
          isOpen={isCloudShelfOpen}
          onClose={onCloudShelfClose}
          book={rawBook}
        />
      )}
    </>
  );
}

export default EditorialBookDetail;
