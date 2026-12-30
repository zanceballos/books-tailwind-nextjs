import React, { useEffect, useMemo, useState } from "react";
import Head from "next/head";
import NextLink from "next/link";
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  IconButton,
  NumberInput,
  NumberInputField,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  Progress,
  SimpleGrid,
  Skeleton,
  Stack,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Text,
  Tooltip,
  useDisclosure,
} from "@chakra-ui/react";
import {
  FiChevronDown,
  FiChevronRight,
  FiChevronUp,
  FiEdit2,
  FiPlus,
  FiTrash2,
} from "react-icons/fi";
import {
  collection,
  onSnapshot,
} from "firebase/firestore";
import {
  snapshotToBook,
  type BookSnapshot,
} from "../../lib/googleBooks";
import {
  useReaderStore,
  type ShelfBookEntry,
  type ShelfType,
} from "../../hooks/useReaderStore";
import { useAuth } from "../../service/AuthService";
import { db, firestore } from "../../config/firebase";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookCover } from "../BookUI/BookCover";
import { useQuickPreview } from "../BookUI/QuickPreviewDrawer";
import { BookQuickActions } from "../BookUI/BookQuickActions";
import { ScheduleReadingWidget } from "../BookUI/ScheduleReadingWidget";
import ShelfVibeCheckCard from "./ShelfVibeCheckCard";
import ShelfMatchmakerCard from "./ShelfMatchmakerCard";
import { ShelfDiagnosisCard as LibraryShelfDiagnosis } from "./ShelfDiagnosisCard";
import { ShelfDiagnosisCard } from "../Wrapped/WrappedEntryCards";
import AddBookshelfModal from "../Bookshelves/AddBookshelfModal";
import EditBookshelfModal from "../Bookshelves/EditBookshelfModal";
import { BookifyOwl } from "../mascots/BookifyOwl";
import {
  FloatingIllustration,
  TabContentTransition,
} from "../motion/MotionPrimitives";
import { useEditorialToast } from "../ui/ToastProvider";
import { useConfirm } from "../ui/ConfirmModal";
import { GuestSignInState } from "../ui/GuestSignInState";
import {
  CustomShelvesSkeleton,
  LibraryCardsSkeleton,
  SyncStatusPill,
} from "../ui/FirestoreHydrationLoader";

interface CloudShelf {
  id: string;
  name: string;
  description?: string;
  desc?: string;
  bookCount?: number;
  createdAt?: unknown;
}

export interface MyLibraryViewProps {
  initialTab?: "reading" | "want-to-read" | "finished" | "favourites";
}

const TAB_ORDER = ["reading", "want-to-read", "finished", "favourites"] as const;

export function MyLibraryView({ initialTab = "reading" }: MyLibraryViewProps) {
  const {
    isSyncing,
    hydration,
    retrySync,
    shelfCounts,
    addToShelf,
    getBooksByShelf,
    getShelfForBook,
    moveToShelf,
    removeFromShelf,
    getBookProgress,
    updateProgress,
    markTodayRead,
    getFavourites,
    toggleFavourite,
    customShelves,
    getCustomShelfIdsForBook,
    createCustomShelf,
    toggleBookInCustomShelf,
    deleteCustomShelf: deleteCustomShelfFromStore,
    totalPagesLogged,
    streaks,
  } = useReaderStore();
  const { currentUser, authLoading } = useAuth();
  const { openPreview } = useQuickPreview();
  const toast = useEditorialToast();
  const confirm = useConfirm();

  const [tabIndex, setTabIndex] = useState(
    Math.max(0, TAB_ORDER.indexOf(initialTab))
  );
  const [cloudShelves, setCloudShelves] = useState<CloudShelf[]>([]);
  const [draftPage, setDraftPage] = useState<string>("");
  const [draftTotal, setDraftTotal] = useState<string>("");
  const [expandedShelfId, setExpandedShelfId] = useState<string | null>(null);
  const [expandedShelfBooks, setExpandedShelfBooks] = useState<
    Record<string, Array<{ bookid: string; id?: string; volumeInfo?: Record<string, unknown> }>>
  >({});
  const [selectedShelf, setSelectedShelf] = useState<CloudShelf | null>(null);

  const {
    isOpen: isAddOpen,
    onOpen: onAddOpen,
    onClose: onAddClose,
  } = useDisclosure();
  const {
    isOpen: isEditOpen,
    onOpen: onEditOpen,
    onClose: onEditClose,
  } = useDisclosure();

  useEffect(() => {
    setCloudShelves([]);
    setExpandedShelfId(null);
    setExpandedShelfBooks({});
    setSelectedShelf(null);
    setDraftPage("");
    setDraftTotal("");

    if (!currentUser || !firestore) {
      return;
    }

    const shelvesCol = collection(
      firestore,
      "users",
      currentUser.uid,
      "bookshelves"
    );

    const unsubscribe = onSnapshot(
      shelvesCol,
      (shelvesSnap) => {
        setCloudShelves(
          shelvesSnap.docs.map((docSnap) => ({
            id: docSnap.id,
            ...(docSnap.data() as Omit<CloudShelf, "id">),
          }))
        );
      },
      (error) => {
        console.warn("Could not listen to cloud bookshelves:", error);
      }
    );

    return () => unsubscribe();
  }, [currentUser]);

  const readingBooks = getBooksByShelf("reading");
  const wantBooks = getBooksByShelf("want-to-read");
  const finishedBooks = getBooksByShelf("finished");
  const allFavourites = useMemo(() => getFavourites(), [getFavourites]);

  const isLibraryHydrating =
    Boolean(currentUser) &&
    !hydration.library.hasHydratedOnce &&
    hydration.library.status === "hydrating";
  const isFavsHydrating =
    Boolean(currentUser) &&
    !hydration.favourites.hasHydratedOnce &&
    hydration.favourites.status === "hydrating";
  const isCustomShelvesHydrating =
    Boolean(currentUser) &&
    !hydration.customShelves.hasHydratedOnce &&
    hydration.customShelves.status === "hydrating";
  const effectiveCustomShelves =
    customShelves.length > 0 ? customShelves : cloudShelves;

  if (authLoading) {
    return (
      <>
        <Head>
          <title>
            {initialTab === "favourites"
              ? "Favourites · JawaShelf"
              : "My Library · JawaShelf"}
          </title>
        </Head>
        <Stack spacing={6}>
          <Skeleton h="42px" w="280px" borderRadius="10px" />
          <SimpleGrid columns={{ base: 1, lg: 12 }} spacing={6}>
            <Skeleton gridColumn={{ lg: "span 5" }} h="170px" borderRadius="16px" />
            <Skeleton gridColumn={{ lg: "span 7" }} h="170px" borderRadius="16px" />
          </SimpleGrid>
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
            <Skeleton h="156px" borderRadius="16px" />
            <Skeleton h="156px" borderRadius="16px" />
          </SimpleGrid>
        </Stack>
      </>
    );
  }

  if (!currentUser) {
    const isFavView = initialTab === "favourites";
    return (
      <>
        <Head>
          <title>
            {isFavView ? "Favourites · JawaShelf" : "My Library · JawaShelf"}
          </title>
        </Head>
        <GuestSignInState
          eyebrow={isFavView ? "Synced Favourites" : "Synced Library & Shelves"}
          title={
            isFavView
              ? "Sign in to keep your favourite books close"
              : "Sign in to access your synced bookshelves"
          }
          description={
            isFavView
              ? "Heart the editions you love and access your curated favourites list from any device with Cloud Firestore sync."
              : "Organize what you are reading, track your page progress, and keep your margin notes synced seamlessly across devices."
          }
        />
      </>
    );
  }

  const addCloudShelf = async (name: string, desc: string) => {
    if (!name.trim() || !desc.trim()) {
      toast({
        title: "Name and description are required",
        status: "warning",
      });
      return;
    }
    const createdId = await createCustomShelf(name.trim(), desc.trim());
    if (createdId) {
      toast({
        title: `Created shelf "${name.trim()}"`,
        status: "success",
      });
    }
  };

  const updateCloudShelf = async (
    shelfId: string,
    updatedData: Partial<CloudShelf>
  ) => {
    if (!currentUser || !db) return;
    try {
      await db
        .collection("users")
        .doc(currentUser.uid)
        .collection("bookshelves")
        .doc(shelfId)
        .update(updatedData);
      toast({ title: "Shelf updated", status: "success" });
    } catch {
      toast({ title: "Could not update shelf", status: "error" });
    }
  };

  const deleteCloudShelf = async (
    id: string,
    name: string,
    bookCount = 0
  ) => {
    const ok = await confirm({
      title: `Delete "${name}"?`,
      description: `This permanently deletes "${name}" and removes ${bookCount} ${
        bookCount === 1 ? "book" : "books"
      } from it. Your core reading shelves and favourites will not be affected.`,
      confirmLabel: "Delete Shelf",
      tone: "danger",
    });
    if (!ok) return;

    const deleted = await deleteCustomShelfFromStore(id);
    if (deleted) {
      if (expandedShelfId === id) setExpandedShelfId(null);
      toast({
        title: `Deleted shelf "${name}"`,
        status: "info",
      });
    }
  };

  const toggleExpandCloudShelf = (shelfId: string) => {
    if (expandedShelfId === shelfId) {
      setExpandedShelfId(null);
      return;
    }
    setExpandedShelfId(shelfId);
    if (!currentUser || !db) return;
    db.collection("users")
      .doc(currentUser.uid)
      .collection("bookshelves")
      .doc(shelfId)
      .collection("books")
      .get()
      .then((snap) => {
        const list = snap.docs.map((d) => ({
          bookid: d.id,
          ...(d.data() as { id?: string; volumeInfo?: Record<string, unknown> }),
        }));
        setExpandedShelfBooks((prev) => ({ ...prev, [shelfId]: list }));
      })
      .catch(() => {
        toast({ title: "Could not load shelf books", status: "error" });
      });
  };

  const removeBookFromCloudShelfInline = async (
    shelfId: string,
    shelfName: string,
    bookRow: { bookid: string; id?: string; volumeInfo?: Record<string, unknown> }
  ) => {
    const rawId = bookRow.id || bookRow.bookid;
    const vi = bookRow.volumeInfo as
      | { title?: string; authors?: string[]; imageLinks?: { thumbnail?: string } }
      | undefined;
    const title = vi?.title || "Book";
    const snapshot: BookSnapshot = {
      id: rawId,
      title,
      subtitle: null,
      authors: Array.isArray(vi?.authors) ? vi.authors : [],
      coverUrl: vi?.imageLinks?.thumbnail?.replace("http:", "https:") || null,
      openLibraryCoverUrl: null,
      pageCount: null,
      estimatedReadingMinutes: null,
      categories: [],
      averageRating: null,
      publishedDate: null,
      previewLink: null,
      webReaderLink: null,
    };
    const prevRows = expandedShelfBooks[shelfId] ?? [];
    setExpandedShelfBooks((prev) => ({
      ...prev,
      [shelfId]: prevRows.filter((b) => b.bookid !== bookRow.bookid),
    }));
    const removed = await toggleBookInCustomShelf(shelfId, snapshot);
    if (removed === null) {
      setExpandedShelfBooks((prev) => ({ ...prev, [shelfId]: prevRows }));
      return;
    }
    toast({
      title: `Removed from ${shelfName}`,
      description: title,
      status: "info",
      duration: 4500,
      action: {
        label: "Undo",
        onClick: () => {
          toggleBookInCustomShelf(shelfId, snapshot).then(() => {
            setExpandedShelfBooks((prev) => ({
              ...prev,
              [shelfId]: prevRows,
            }));
          });
        },
      },
    });
  };

  const handleRemoveFromShelf = async (entry: ShelfBookEntry) => {
    const prevShelf = entry.shelf;
    const prevPage = entry.progress.currentPage;
    const prevTotal = entry.progress.totalPages;
    const ok = await confirm({
      title: "Remove book from shelf?",
      description: `"${entry.book.title}" will be removed from this shelf.`,
      confirmLabel: "Remove Book",
      tone: "danger",
    });
    if (!ok) return;
    if (!removeFromShelf(entry.book.id)) return;
    toast({
      title: "Removed from shelf",
      description: entry.book.title,
      status: "info",
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          addToShelf(entry.book, prevShelf);
          if (prevPage > 0 || prevTotal) {
            updateProgress(entry.book.id, prevPage, prevTotal, entry.book);
          }
        },
      },
    });
  };

  const handleMoveShelf = (entry: ShelfBookEntry, target: ShelfType) => {
    if (!moveToShelf(entry.book.id, target)) return;
    const labelMap: Record<ShelfType, string> = {
      reading: "Currently Reading",
      "want-to-read": "Want to Read",
      finished: "Finished",
    };
    toast({
      title: `Moved to ${labelMap[target]}`,
      description: entry.book.title,
      status: "success",
      duration: 2200,
    });
  };

  const handleRemoveFavourite = (snap: BookSnapshot) => {
    const result = toggleFavourite(snap);
    if (result === null) return;
    toast({
      title: "Removed from Favourites",
      description: snap.title,
      status: "info",
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          toggleFavourite(snap);
        },
      },
    });
  };

  const renderShelfEntries = (entries: ShelfBookEntry[], shelf: ShelfType) => {
    if (isLibraryHydrating) {
      return <LibraryCardsSkeleton count={4} />;
    }
    if (entries.length === 0) {
      return (
        <Flex
          direction="column"
          align="center"
          justify="center"
          borderTop="1px solid"
          borderBottom="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
          py={12}
          px={6}
          textAlign="center"
        >
          <FloatingIllustration amplitude={5} duration={5.2} mb={3}>
            <BookifyOwl variant="reading" size={172} />
          </FloatingIllustration>
          <Heading
            as="h3"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize="xl"
            mb={1.5}
          >
            This shelf is waiting for its first book
          </Heading>
          <Text
            fontSize="sm"
            color={EDITORIAL_TOKENS.colors.inkMuted}
            mb={5}
            maxW="380px"
          >
            Discover verified editions and shelve them with one click.
          </Text>
          <Button as={NextLink} href="/explore" variant="editorial" size="sm">
            Explore Library
          </Button>
        </Flex>
      );
    }

    return (
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
        {entries.map((entry) => {
          const progress = getBookProgress(entry.book.id);
          return (
            <Flex
              key={entry.book.id}
              bg={EDITORIAL_TOKENS.colors.surfaceElevated}
              border="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
              borderRadius="16px"
              p={4}
              gap={4}
              align="flex-start"
              boxShadow={EDITORIAL_TOKENS.shadows.card}
            >
              <Box
                cursor="pointer"
                onClick={() => openPreview(snapshotToBook(entry.book))}
              >
                <BookCover
                  src={entry.book.coverUrl}
                  fallbackSrc={entry.book.openLibraryCoverUrl}
                  isbn13={entry.book.isbn13}
                  isbn10={entry.book.isbn10}
                  title={entry.book.title}
                  authors={entry.book.authors}
                  size="sm"
                  width="86px"
                />
              </Box>

              <Flex
                direction="column"
                flex={1}
                minW={0}
                justify="space-between"
                minH="128px"
              >
                <Box>
                  <Text
                    as={NextLink}
                    href={`/books/details/${encodeURIComponent(entry.book.id)}`}
                    fontFamily={EDITORIAL_TOKENS.fonts.display}
                    fontSize="md"
                    fontWeight={600}
                    color={EDITORIAL_TOKENS.colors.ink}
                    noOfLines={2}
                    _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
                  >
                    {entry.book.title}
                  </Text>
                  <Text
                    fontSize="xs"
                    color={EDITORIAL_TOKENS.colors.inkMuted}
                    noOfLines={1}
                    mt={0.5}
                  >
                    {entry.book.authors.join(", ")}
                  </Text>

                  {shelf === "reading" && progress && (
                    <Box mt={3}>
                      <Flex justify="space-between" fontSize="11px" mb={1}>
                        <Text
                          fontWeight={600}
                          color={EDITORIAL_TOKENS.colors.accent}
                        >
                          {progress.currentPage}
                          {progress.totalPages
                            ? ` / ${progress.totalPages} pp`
                            : " pp"}
                        </Text>
                        {progress.formattedFinishDate && (
                          <Text color={EDITORIAL_TOKENS.colors.inkMuted}>
                            Est. {progress.formattedFinishDate}
                          </Text>
                        )}
                      </Flex>
                      <Progress
                        value={progress.percentage}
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
                  )}
                </Box>

                <Flex
                  align="center"
                  justify="space-between"
                  mt={3}
                  gap={2}
                  flexWrap="wrap"
                >
                  <HStack spacing={1.5}>
                    {shelf === "reading" && progress && (
                      <Popover
                        placement="top-start"
                        onOpen={() => {
                          setDraftPage(String(progress.currentPage));
                          setDraftTotal(
                            progress.totalPages ? String(progress.totalPages) : ""
                          );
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
                                Log Pages
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent
                              bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                              borderColor={EDITORIAL_TOKENS.colors.border}
                              boxShadow={EDITORIAL_TOKENS.shadows.card}
                              w="220px"
                            >
                              <PopoverArrow bg={EDITORIAL_TOKENS.colors.surfaceElevated} />
                              <PopoverBody
                                as="form"
                                p={3}
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const parsedPage = Number.parseInt(draftPage, 10);
                                  if (!Number.isFinite(parsedPage) || parsedPage < 0) return;
                                  const parsedTotal = draftTotal.trim()
                                    ? Number.parseInt(draftTotal, 10)
                                    : null;
                                  const nextTotal =
                                    parsedTotal && Number.isFinite(parsedTotal) && parsedTotal > 0
                                      ? parsedTotal
                                      : progress.totalPages ?? null;
                                  const clamped = nextTotal
                                    ? Math.min(parsedPage, nextTotal)
                                    : Math.max(0, parsedPage);
                                  const bookFull = snapshotToBook(entry.book);
                                  if (updateProgress(entry.book.id, clamped, nextTotal, bookFull)) {
                                    if (clamped > progress.currentPage) {
                                      markTodayRead(clamped - progress.currentPage);
                                    }
                                    toast({
                                      title:
                                        nextTotal && clamped >= nextTotal
                                          ? "Book finished!"
                                          : "Progress updated",
                                      description: `Page ${clamped}${
                                        nextTotal ? ` of ${nextTotal}` : ""
                                      } saved.`,
                                      status: "success",
                                      duration: 2200,
                                    });
                                  }
                                  onClose();
                                }}
                              >
                                <Text fontSize="xs" fontWeight={600} mb={1}>
                                  Pages Read
                                </Text>
                                <NumberInput
                                  size="xs"
                                  min={0}
                                  max={99999}
                                  value={draftPage}
                                  onChange={(v) => setDraftPage(v)}
                                  mb={2}
                                >
                                  <NumberInputField borderRadius="md" />
                                </NumberInput>
                                <Text
                                  fontSize="xs"
                                  color={EDITORIAL_TOKENS.colors.inkMuted}
                                  mb={1}
                                >
                                  Total Pages
                                </Text>
                                <NumberInput
                                  size="xs"
                                  min={1}
                                  max={99999}
                                  value={draftTotal}
                                  onChange={(v) => setDraftTotal(v)}
                                  mb={2.5}
                                >
                                  <NumberInputField
                                    borderRadius="md"
                                    placeholder="e.g. 320"
                                  />
                                </NumberInput>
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
                    )}
                    {shelf !== "reading" && (
                      <Button
                        size="xs"
                        variant="editorialSoft"
                        onClick={() => handleMoveShelf(entry, "reading")}
                      >
                        Start Reading
                      </Button>
                    )}
                    {shelf !== "finished" && (
                      <Button
                        size="xs"
                        variant="editorialOutline"
                        onClick={() => handleMoveShelf(entry, "finished")}
                      >
                        Mark Finished
                      </Button>
                    )}
                  </HStack>

                  <Tooltip label="Remove from shelf">
                    <IconButton
                      aria-label="Remove book from shelf"
                      size="xs"
                      variant="ghost"
                      color={EDITORIAL_TOKENS.colors.inkSubtle}
                      _hover={{ color: EDITORIAL_TOKENS.colors.danger }}
                      icon={<Icon as={FiTrash2} boxSize={3.5} />}
                      onClick={() => handleRemoveFromShelf(entry)}
                    />
                  </Tooltip>
                </Flex>
              </Flex>
            </Flex>
          );
        })}
      </SimpleGrid>
    );
  };

  return (
    <>
      <Head>
        <title>My Library · JawaShelf</title>
      </Head>

      <Stack spacing={8}>
        {/* Header */}
        <Flex
          direction={{ base: "column", md: "row" }}
          align={{ base: "flex-start", md: "flex-end" }}
          justify="space-between"
          gap={4}
        >
          <Box>
            <Heading
              as="h1"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize={{ base: "2xl", md: "4xl" }}
              color={EDITORIAL_TOKENS.colors.ink}
            >
              My Library &amp; Shelves
            </Heading>
            <HStack spacing={3} mt={1} flexWrap="wrap">
              <Text
                fontFamily={EDITORIAL_TOKENS.fonts.serif}
                fontSize="sm"
                color={EDITORIAL_TOKENS.colors.inkMuted}
              >
                {isLibraryHydrating || isSyncing
                  ? "Syncing your library from Cloud Firestore…"
                  : `${shelfCounts.total} shelved editions · ${allFavourites.length} favourites`}
              </Text>
              <SyncStatusPill state={hydration.library} onRetry={retrySync} />
            </HStack>
          </Box>

          {currentUser && (
            <Button
              size="sm"
              variant="editorial"
              leftIcon={<Icon as={FiPlus} />}
              onClick={onAddOpen}
            >
              New Cloud Shelf
            </Button>
          )}
        </Flex>

        {/* Clean Hairline-Ruled Stats + Schedule Row (Zero Boxed Icon Mini-Cards) */}
        <SimpleGrid columns={{ base: 1, lg: 12 }} spacing={6} alignItems="stretch">
          <Box
            gridColumn={{ lg: "span 5" }}
            borderTop="1px solid"
            borderBottom="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
            py={4}
            display="flex"
            alignItems="center"
          >
            <SimpleGrid columns={2} columnGap={8} rowGap={5} w="100%">
              {[
                { label: "Books Finished", value: String(shelfCounts.finished) },
                {
                  label: "Pages Logged",
                  value: totalPagesLogged.toLocaleString(),
                },
                { label: "Weekly Rhythm", value: `${streaks.weeklyStreak}w` },
                { label: "Favourites", value: String(allFavourites.length) },
              ].map((metric) => (
                <Box key={metric.label}>
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.display}
                    fontSize={{ base: "2xl", md: "3xl" }}
                    fontWeight={600}
                    color={EDITORIAL_TOKENS.colors.ink}
                    lineHeight="1.1"
                  >
                    {metric.value}
                  </Text>
                  <Text
                    fontSize="xs"
                    color={EDITORIAL_TOKENS.colors.inkMuted}
                    mt={1}
                  >
                    {metric.label}
                  </Text>
                </Box>
              ))}
            </SimpleGrid>
          </Box>

          <Box gridColumn={{ lg: "span 7" }}>
            <ScheduleReadingWidget compact />
          </Box>
        </SimpleGrid>

        {/* Shelf Vibe Check & Gap Analysis (mode: "vibe") */}
        <ShelfVibeCheckCard />

        {/* Deterministic Shelf Diagnosis Banner -> /wrapped */}
        <LibraryShelfDiagnosis />

        {/* Shelf-scoped Wrapped Diagnosis Card */}
        {tabIndex < 3 && (
          <ShelfDiagnosisCard
            shelfName={
              tabIndex === 0
                ? "Currently Reading"
                : tabIndex === 1
                ? "Want to Read"
                : "Finished"
            }
            entries={
              tabIndex === 0
                ? readingBooks
                : tabIndex === 1
                ? wantBooks
                : finishedBooks
            }
          />
        )}

        {/* Shelf Matchmaker ("Pick My Next Read") on Want to Read tab */}
        {tabIndex === 1 && wantBooks.length >= 2 && (
          <ShelfMatchmakerCard wantBooks={wantBooks} />
        )}

        {/* Clean Underline Tabbed Shelf View */}
        <Tabs index={tabIndex} onChange={setTabIndex} variant="unstyled">
          <TabList
            gap={6}
            overflowX="auto"
            borderBottom="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
            className="editorial-scroll"
          >
            {[
              { label: "Currently Reading", count: isLibraryHydrating ? "–" : readingBooks.length },
              { label: "Want to Read", count: isLibraryHydrating ? "–" : wantBooks.length },
              { label: "Finished", count: isLibraryHydrating ? "–" : finishedBooks.length },
              { label: "Favourites", count: isFavsHydrating ? "–" : allFavourites.length },
            ].map((tab) => (
              <Tab
                key={tab.label}
                flexShrink={0}
                px={0}
                pb={3}
                fontSize="sm"
                fontWeight={500}
                color={EDITORIAL_TOKENS.colors.inkMuted}
                borderBottom="2px solid"
                borderColor="transparent"
                mb="-1px"
                _selected={{
                  color: EDITORIAL_TOKENS.colors.ink,
                  fontWeight: 600,
                  borderColor: EDITORIAL_TOKENS.colors.accent,
                }}
              >
                <HStack spacing={1.5}>
                  <Text>{tab.label}</Text>
                  <Text
                    as="span"
                    fontSize="xs"
                    color={EDITORIAL_TOKENS.colors.inkSubtle}
                  >
                    ({tab.count})
                  </Text>
                </HStack>
              </Tab>
            ))}
          </TabList>

          <TabPanels mt={6}>
            <TabPanel p={0}>
              <TabContentTransition activeKey={`shelf-reading-${tabIndex}`}>
                {renderShelfEntries(readingBooks, "reading")}
              </TabContentTransition>
            </TabPanel>
            <TabPanel p={0}>
              <TabContentTransition activeKey={`shelf-want-${tabIndex}`}>
                {renderShelfEntries(wantBooks, "want-to-read")}
              </TabContentTransition>
            </TabPanel>
            <TabPanel p={0}>
              <TabContentTransition activeKey={`shelf-finished-${tabIndex}`}>
                {renderShelfEntries(finishedBooks, "finished")}
              </TabContentTransition>
            </TabPanel>
            <TabPanel p={0}>
              <TabContentTransition activeKey={`shelf-favs-${tabIndex}`}>
                {isFavsHydrating ? (
                  <LibraryCardsSkeleton count={4} />
                ) : allFavourites.length === 0 ? (
                  <Flex
                    direction="column"
                    align="center"
                    justify="center"
                    borderTop="1px solid"
                    borderBottom="1px solid"
                    borderColor={EDITORIAL_TOKENS.colors.border}
                    py={12}
                    px={6}
                    textAlign="center"
                  >
                    <FloatingIllustration amplitude={5} duration={5.2} mb={3}>
                      <BookifyOwl variant="reading" size={172} />
                    </FloatingIllustration>
                    <Heading
                      as="h3"
                      fontFamily={EDITORIAL_TOKENS.fonts.display}
                      fontSize="xl"
                      mb={1.5}
                    >
                      No favourites saved yet
                    </Heading>
                    <Text
                      fontSize="sm"
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      mb={5}
                      maxW="380px"
                    >
                      Tap the heart icon on any book card or detail page to
                      collect your all-time favourites here.
                    </Text>
                    <Button
                      as={NextLink}
                      href="/explore"
                      variant="editorial"
                      size="sm"
                    >
                      Browse Books
                    </Button>
                  </Flex>
                ) : (
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
                    {allFavourites.map((snap) => {
                      const shelfStatus = getShelfForBook(snap.id);
                      const shelfIds = getCustomShelfIdsForBook(snap.id);
                      const shelfNames = shelfIds
                        .map((id) => customShelves.find((s) => s.id === id)?.name)
                        .filter(Boolean) as string[];
                      return (
                        <Flex
                          key={snap.id}
                          bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                          border="1px solid"
                          borderColor={EDITORIAL_TOKENS.colors.border}
                          borderRadius="16px"
                          p={4}
                          gap={4}
                          align="center"
                          boxShadow={EDITORIAL_TOKENS.shadows.card}
                        >
                          <Box
                            cursor="pointer"
                            onClick={() => openPreview(snapshotToBook(snap))}
                            flexShrink={0}
                          >
                            <BookCover
                              src={snap.coverUrl}
                              fallbackSrc={snap.openLibraryCoverUrl}
                              isbn13={snap.isbn13}
                              isbn10={snap.isbn10}
                              title={snap.title}
                              authors={snap.authors}
                              size="sm"
                              width="76px"
                            />
                          </Box>

                          <Box flex={1} minW={0}>
                            <Text
                              as={NextLink}
                              href={`/books/details/${encodeURIComponent(snap.id)}`}
                              fontFamily={EDITORIAL_TOKENS.fonts.display}
                              fontSize="md"
                              fontWeight={600}
                              color={EDITORIAL_TOKENS.colors.ink}
                              noOfLines={2}
                              _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
                            >
                              {snap.title}
                            </Text>
                            <Text
                              fontSize="xs"
                              color={EDITORIAL_TOKENS.colors.inkMuted}
                              noOfLines={1}
                              mt={0.5}
                            >
                              {snap.authors.join(", ")}
                            </Text>
                            {(shelfStatus || shelfNames.length > 0) && (
                              <HStack spacing={1.5} mt={2} flexWrap="wrap">
                                {shelfStatus && (
                                  <Badge
                                    colorScheme="fig"
                                    variant="subtle"
                                    fontSize="10px"
                                    borderRadius="full"
                                    px={2}
                                  >
                                    {shelfStatus === "reading"
                                      ? "Reading"
                                      : shelfStatus === "finished"
                                      ? "Finished"
                                      : "Want to Read"}
                                  </Badge>
                                )}
                                {shelfNames.map((sName) => (
                                  <Badge
                                    key={sName}
                                    colorScheme="purple"
                                    variant="outline"
                                    fontSize="10px"
                                    borderRadius="full"
                                    px={2}
                                  >
                                    {sName}
                                  </Badge>
                                ))}
                              </HStack>
                            )}
                            <Box mt={2.5}>
                              <BookQuickActions
                                book={snap}
                                alwaysVisible
                                removeLabel="Remove from Favourites"
                                onRemove={() => handleRemoveFavourite(snap)}
                              />
                            </Box>
                          </Box>
                        </Flex>
                      );
                    })}
                  </SimpleGrid>
                )}
              </TabContentTransition>
            </TabPanel>
          </TabPanels>
        </Tabs>

        {/* Custom Cloud Bookshelves */}
        {currentUser && (
          <Box
            pt={6}
            borderTop="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            <Flex align="center" justify="space-between" mb={4} gap={3} flexWrap="wrap">
              <HStack spacing={3}>
                <Heading
                  as="h2"
                  fontFamily={EDITORIAL_TOKENS.fonts.display}
                  fontSize="xl"
                  color={EDITORIAL_TOKENS.colors.ink}
                >
                  Custom Cloud Bookshelves
                </Heading>
                <SyncStatusPill
                  state={hydration.customShelves}
                  onRetry={retrySync}
                />
              </HStack>
              <Button
                size="xs"
                variant="editorialOutline"
                leftIcon={<Icon as={FiPlus} />}
                onClick={onAddOpen}
              >
                Create Shelf
              </Button>
            </Flex>

            {isCustomShelvesHydrating ? (
              <CustomShelvesSkeleton count={3} />
            ) : effectiveCustomShelves.length === 0 ? (
              <Text
                fontFamily={EDITORIAL_TOKENS.fonts.serif}
                fontSize="sm"
                color={EDITORIAL_TOKENS.colors.inkMuted}
                py={3}
              >
                Create custom themed cloud bookshelves (such as &ldquo;Summer
                Travel&rdquo; or &ldquo;Book Club Picks&rdquo;) synced to your
                account.
              </Text>
            ) : (
              <Stack
                spacing={0}
                borderTop="1px solid"
                borderColor={EDITORIAL_TOKENS.colors.border}
              >
                {effectiveCustomShelves.map((shelf) => {
                  const isExpanded = expandedShelfId === shelf.id;
                  const inlineBooks = expandedShelfBooks[shelf.id] ?? [];
                  const bookCount = shelf.bookCount || 0;
                  return (
                    <Box
                      key={shelf.id}
                      borderBottom="1px solid"
                      borderColor={EDITORIAL_TOKENS.colors.border}
                    >
                      <Flex
                        align="center"
                        justify="space-between"
                        py={4}
                        px={2}
                        transition="background-color 0.16s ease"
                        _hover={{ bg: EDITORIAL_TOKENS.colors.surface }}
                      >
                        <Box
                          as={NextLink}
                          href={`/bookshelves/shelve/${encodeURIComponent(shelf.id)}`}
                          minW={0}
                          pr={4}
                          flex={1}
                        >
                          <Text
                            fontFamily={EDITORIAL_TOKENS.fonts.display}
                            fontWeight={600}
                            color={EDITORIAL_TOKENS.colors.ink}
                            noOfLines={1}
                          >
                            {shelf.name}
                          </Text>
                          <Text
                            fontSize="xs"
                            color={EDITORIAL_TOKENS.colors.inkMuted}
                            noOfLines={1}
                            mt={0.5}
                          >
                            {bookCount} {bookCount === 1 ? "book" : "books"}
                            {shelf.description || shelf.desc
                              ? ` · ${shelf.description || shelf.desc}`
                              : ""}
                          </Text>
                        </Box>

                        <HStack spacing={1} flexShrink={0}>
                          <Tooltip
                            label={isExpanded ? "Hide books" : "Manage books"}
                            hasArrow
                          >
                            <IconButton
                              aria-label={isExpanded ? "Collapse shelf" : "Expand shelf"}
                              size="xs"
                              variant="ghost"
                              icon={
                                <Icon
                                  as={isExpanded ? FiChevronUp : FiChevronDown}
                                  boxSize={4}
                                />
                              }
                              onClick={() => toggleExpandCloudShelf(shelf.id)}
                            />
                          </Tooltip>
                          <IconButton
                            aria-label="Edit shelf"
                            size="xs"
                            variant="ghost"
                            icon={<Icon as={FiEdit2} boxSize={3.5} />}
                            onClick={() => {
                              setSelectedShelf(shelf);
                              onEditOpen();
                            }}
                          />
                          <IconButton
                            aria-label="Delete shelf"
                            size="xs"
                            variant="ghost"
                            color={EDITORIAL_TOKENS.colors.danger}
                            icon={<Icon as={FiTrash2} boxSize={3.5} />}
                            onClick={() =>
                              deleteCloudShelf(shelf.id, shelf.name, bookCount)
                            }
                          />
                          <IconButton
                            as={NextLink}
                            href={`/bookshelves/shelve/${encodeURIComponent(shelf.id)}`}
                            aria-label="Open shelf"
                            size="xs"
                            variant="ghost"
                            icon={
                              <Icon
                                as={FiChevronRight}
                                color={EDITORIAL_TOKENS.colors.inkSubtle}
                              />
                            }
                          />
                        </HStack>
                      </Flex>

                      {isExpanded && (
                        <Box
                          px={3}
                          pb={4}
                          pt={1}
                          bg={EDITORIAL_TOKENS.colors.surface}
                          borderRadius="12px"
                          mb={3}
                        >
                          {inlineBooks.length === 0 ? (
                            <Text
                              fontSize="xs"
                              color={EDITORIAL_TOKENS.colors.inkMuted}
                              py={2}
                            >
                              No books in this shelf yet. Use the shelf icon on
                              any book card to add titles here.
                            </Text>
                          ) : (
                            <Stack spacing={2}>
                              {inlineBooks.map((b) => {
                                const bTitle =
                                  (b.volumeInfo?.title as string) || "Untitled";
                                const bId = b.id || b.bookid;
                                return (
                                  <Flex
                                    key={b.bookid}
                                    align="center"
                                    justify="space-between"
                                    gap={3}
                                    py={1.5}
                                    px={2}
                                    bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                                    borderRadius="10px"
                                    border="1px solid"
                                    borderColor={EDITORIAL_TOKENS.colors.borderSubtle}
                                  >
                                    <Text
                                      as={NextLink}
                                      href={`/books/details/${encodeURIComponent(bId)}`}
                                      fontSize="xs"
                                      fontWeight={600}
                                      noOfLines={1}
                                      flex={1}
                                      _hover={{
                                        color: EDITORIAL_TOKENS.colors.accent,
                                      }}
                                    >
                                      {bTitle}
                                    </Text>
                                    <Tooltip label="Remove from shelf" hasArrow>
                                      <IconButton
                                        aria-label={`Remove ${bTitle} from ${shelf.name}`}
                                        size="xs"
                                        variant="ghost"
                                        color={EDITORIAL_TOKENS.colors.danger}
                                        icon={<Icon as={FiTrash2} boxSize={3} />}
                                        onClick={() =>
                                          removeBookFromCloudShelfInline(
                                            shelf.id,
                                            shelf.name,
                                            b
                                          )
                                        }
                                      />
                                    </Tooltip>
                                  </Flex>
                                );
                              })}
                            </Stack>
                          )}
                        </Box>
                      )}
                    </Box>
                  );
                })}
              </Stack>
            )}
          </Box>
        )}
      </Stack>

      {currentUser && (
        <>
          <AddBookshelfModal
            isOpen={isAddOpen}
            onClose={onAddClose}
            addBookshelve={addCloudShelf}
          />
          <EditBookshelfModal
            isOpen={isEditOpen}
            onClose={onEditClose}
            updateBookshelve={updateCloudShelf}
            currentShelf={selectedShelf}
          />
        </>
      )}
    </>
  );
}

export default MyLibraryView;
