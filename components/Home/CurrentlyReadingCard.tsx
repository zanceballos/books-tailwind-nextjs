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
import {
  JawaRecapButton,
  JawaRecapPanel,
  useJawaRecap,
} from "../JawaRecapControl";
import { BookifyOwl } from "../mascots/BookifyOwl";
import {
  CurrentlyReadingSkeleton,
  SyncStatusPill,
} from "../ui/FirestoreHydrationLoader";
import { FloatingIllustration } from "../motion/MotionPrimitives";
import { useEditorialToast } from "../ui/ToastProvider";
import { SnapSyncTrigger } from "../BookUI/SnapSyncModal";

/**
 * Compact Currently Reading companion card displaying active book progress,
 * finish-date estimate, spoiler-free Jawa recap, and inline "Update Page" control.
 */
export function CurrentlyReadingCard() {
  const {
    isAuthenticated,
    hydration,
    retrySync,
    getBooksByShelf,
    getBookProgress,
    updateProgress,
    markTodayRead,
    streaks,
  } = useReaderStore();
  const toast = useEditorialToast();
  const celebratedStreakRef = React.useRef<boolean>(false);

  React.useEffect(() => {
    if (
      !celebratedStreakRef.current &&
      streaks.currentDayStreak >= 7 &&
      typeof window !== "undefined"
    ) {
      const key = `jawashelf:streak7:${streaks.currentDayStreak}`;
      try {
        if (window.sessionStorage.getItem(key) !== "1") {
          window.sessionStorage.setItem(key, "1");
          celebratedStreakRef.current = true;
          toast({
            title: `Uttini! ${streaks.currentDayStreak}-day reading streak!`,
            description: "Jawa is doing a happy cloak hop for your consistency.",
            status: "success",
            icon: "jawa",
            duration: 4500,
          });
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, [streaks.currentDayStreak, toast]);

  const readingEntries = getBooksByShelf("reading");
  const activeEntry = readingEntries[0] ?? null;
  const progress = activeEntry ? getBookProgress(activeEntry.book.id) : null;

  const [draftPage, setDraftPage] = useState<string>("");
  const [draftTotal, setDraftTotal] = useState<string>("");

  const activeBook = activeEntry?.book ?? null;
  const activeCurrentPage =
    progress?.currentPage ?? activeEntry?.progress.currentPage ?? 0;
  const activeTotalPages = progress?.totalPages ?? activeBook?.pageCount ?? null;
  const activePercentage = progress?.percentage ?? 0;

  const {
    recap,
    cooldownSeconds,
    trigger: handleCatchMeUp,
    dismiss: handleDismissRecap,
  } = useJawaRecap({
    volumeId: activeBook?.id ?? null,
    title: activeBook?.title ?? "",
    authors: activeBook?.authors ?? [],
    categories: activeBook?.categories ?? [],
    description: activeBook?.subtitle ?? "",
    pagesRead: activeCurrentPage,
    totalPages: activeTotalPages,
    progressPercent: activeTotalPages ? activePercentage : 0,
  });

  const libraryHydration = hydration.library;
  if (
    isAuthenticated &&
    !libraryHydration.hasHydratedOnce &&
    libraryHydration.status === "hydrating"
  ) {
    return <CurrentlyReadingSkeleton />;
  }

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
    const parsedPage = Number.parseInt(draftPage, 10);
    if (!Number.isFinite(parsedPage) || parsedPage < 0) return;

    const trimmedTotal = draftTotal.trim();
    const parsedTotal = trimmedTotal ? Number.parseInt(trimmedTotal, 10) : null;
    const nextTotal =
      parsedTotal && Number.isFinite(parsedTotal) && parsedTotal > 0
        ? parsedTotal
        : totalPages ?? null;
    const clampedPage = nextTotal
      ? Math.min(parsedPage, nextTotal)
      : Math.max(0, parsedPage);

    if (!updateProgress(book.id, clampedPage, nextTotal, book)) {
      onClose();
      return;
    }
    const delta = clampedPage > currentPage ? clampedPage - currentPage : undefined;
    if (delta) markTodayRead(delta);
    const completed = Boolean(nextTotal && clampedPage >= nextTotal);
    toast({
      title: completed ? "Book finished!" : "Progress updated",
      description: completed
        ? `Moved "${book.title}" to Finished (${clampedPage}/${nextTotal} pp).`
        : `Page ${clampedPage}${nextTotal ? ` of ${nextTotal}` : ""} logged.`,
      status: "success",
      duration: 2400,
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
            <HStack spacing={2}>
              <Text
                fontSize="11px"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.accent}
              >
                Currently Reading
              </Text>
              <SyncStatusPill state={libraryHydration} onRetry={retrySync} />
            </HStack>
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

      <JawaRecapPanel recap={recap} onDismiss={handleDismissRecap} />

      <Flex
        align="center"
        justify="space-between"
        flexWrap="wrap"
        gap={2}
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

        <HStack spacing={2} flexWrap="wrap">
          <JawaRecapButton
            isLoading={recap.status === "searching"}
            cooldownSeconds={cooldownSeconds}
            onClick={handleCatchMeUp}
          />
          <SnapSyncTrigger
            bookTitle={book.title}
            currentPage={currentPage}
            totalPages={totalPages}
            onSyncPage={(nextPage) => {
              if (updateProgress(book.id, nextPage, totalPages, book)) {
                markTodayRead(Math.max(0, nextPage - currentPage));
                if (totalPages && nextPage >= totalPages) {
                  toast({
                    title: "Uttini! Book finished!",
                    description: `Celebration unlocked for finishing "${book.title}".`,
                    status: "success",
                    icon: "jawa",
                    duration: 4200,
                  });
                }
              }
            }}
          />

          <Popover
            placement="top-end"
            onOpen={() => {
              setDraftPage(String(currentPage));
              setDraftTotal(totalPages ? String(totalPages) : "");
            }}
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
                  w="240px"
                >
                  <PopoverArrow bg={EDITORIAL_TOKENS.colors.surfaceElevated} />
                  <PopoverBody
                    as="form"
                    p={3.5}
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSavePage(onClose);
                    }}
                  >
                    <Text fontSize="xs" fontWeight={600} mb={1.5}>
                      Pages Read
                      {draftTotal && Number.parseInt(draftTotal, 10) > 0
                        ? ` (of ${Number.parseInt(draftTotal, 10)})`
                        : ""}
                    </Text>
                    <NumberInput
                      size="sm"
                      min={0}
                      max={
                        draftTotal && Number.parseInt(draftTotal, 10) > 0
                          ? Number.parseInt(draftTotal, 10)
                          : 99999
                      }
                      value={draftPage}
                      onChange={(val) => setDraftPage(val)}
                      mb={2.5}
                    >
                      <NumberInputField borderRadius="md" />
                    </NumberInput>
                    <Text
                      fontSize="xs"
                      fontWeight={500}
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      mb={1.5}
                    >
                      Total Pages {totalPages ? "(optional edit)" : "(set total)"}
                    </Text>
                    <NumberInput
                      size="sm"
                      min={1}
                      max={99999}
                      value={draftTotal}
                      onChange={(val) => setDraftTotal(val)}
                      mb={3}
                    >
                      <NumberInputField
                        borderRadius="md"
                        placeholder={totalPages ? String(totalPages) : "e.g. 320"}
                      />
                    </NumberInput>
                    <HStack spacing={1.5} mb={2.5}>
                      <Button
                        size="xs"
                        variant="editorialOutline"
                        flex={1}
                        onClick={() => {
                          const base = Number.parseInt(draftPage, 10) || 0;
                          const tot =
                            Number.parseInt(draftTotal, 10) || totalPages || null;
                          const next = tot ? Math.min(base + 10, tot) : base + 10;
                          if (updateProgress(book.id, next, tot, book)) {
                            markTodayRead(Math.max(0, next - currentPage));
                            toast({
                              title:
                                tot && next >= tot
                                  ? "Uttini! Book finished!"
                                  : "Progress updated",
                              description: `Page ${next}${tot ? ` of ${tot}` : ""} logged.`,
                              status: "success",
                              icon: "jawa",
                              duration: tot && next >= tot ? 4200 : 2200,
                            });
                          }
                          onClose();
                        }}
                      >
                        +10
                      </Button>
                      <Button
                        size="xs"
                        variant="editorialOutline"
                        flex={1}
                        onClick={() => {
                          const base = Number.parseInt(draftPage, 10) || 0;
                          const tot =
                            Number.parseInt(draftTotal, 10) || totalPages || null;
                          const next = tot ? Math.min(base + 25, tot) : base + 25;
                          if (updateProgress(book.id, next, tot, book)) {
                            markTodayRead(Math.max(0, next - currentPage));
                            toast({
                              title:
                                tot && next >= tot
                                  ? "Uttini! Book finished!"
                                  : "Progress updated",
                              description: `Page ${next}${tot ? ` of ${tot}` : ""} logged.`,
                              status: "success",
                              icon: "jawa",
                              duration: tot && next >= tot ? 4200 : 2200,
                            });
                          }
                          onClose();
                        }}
                      >
                        +25
                      </Button>
                      <Button
                        size="xs"
                        variant="editorialSoft"
                        flex={1}
                        onClick={() => {
                          const tot =
                            Number.parseInt(draftTotal, 10) ||
                            totalPages ||
                            Math.max(1, currentPage);
                          if (updateProgress(book.id, tot, tot, book)) {
                            markTodayRead(Math.max(0, tot - currentPage));
                            toast({
                              title: "Book finished!",
                              description: `Moved "${book.title}" to Finished.`,
                              status: "success",
                              duration: 2400,
                            });
                          }
                          onClose();
                        }}
                      >
                        Done
                      </Button>
                    </HStack>
                    <Button
                      type="submit"
                      size="xs"
                      w="100%"
                      variant="editorial"
                    >
                      Save Progress
                    </Button>
                  </PopoverBody>
                </PopoverContent>
              </>
            )}
          </Popover>
        </HStack>
      </Flex>
    </Box>
  );
}

export default CurrentlyReadingCard;
