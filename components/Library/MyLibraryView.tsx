import React, { useEffect, useMemo, useState } from "react";
import Head from "next/head";
import NextLink from "next/link";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  IconButton,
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
  FiChevronRight,
  FiEdit2,
  FiHeart,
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
import { ScheduleReadingWidget } from "../BookUI/ScheduleReadingWidget";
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
    shelfCounts,
    getBooksByShelf,
    moveToShelf,
    removeFromShelf,
    getBookProgress,
    getFavourites,
    toggleFavourite,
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
    if (!currentUser || !firestore) {
      setCloudShelves([]);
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

  if (authLoading) {
    return (
      <>
        <Head>
          <title>
            {initialTab === "favourites"
              ? "Favourites · Bookify"
              : "My Library · Bookify"}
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
            {isFavView ? "Favourites · Bookify" : "My Library · Bookify"}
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

  const addCloudShelf = (name: string, desc: string) => {
    if (!currentUser || !db) return;
    if (!name.trim() || !desc.trim()) {
      toast({
        title: "Name and description are required",
        status: "warning",
      });
      return;
    }
    const createdAt = new Date();
    db.collection("users")
      .doc(currentUser.uid)
      .collection("bookshelves")
      .add({
        coverImage: "",
        name: name.trim(),
        description: desc.trim(),
        desc: desc.trim(),
        createdAt,
        bookCount: 0,
        previewImages: [],
      })
      .then(() => {
        toast({
          title: `Created shelf "${name.trim()}"`,
          status: "success",
        });
      })
      .catch(() => {
        toast({ title: "Could not create shelf", status: "error" });
      });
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

  const deleteCloudShelf = async (id: string, name: string) => {
    if (!currentUser || !db) return;
    const ok = await confirm({
      title: `Delete "${name}"?`,
      description:
        "This removes the custom cloud shelf from your account. Books on your synced reading shelves will not be affected.",
      confirmLabel: "Delete Shelf",
      tone: "danger",
    });
    if (!ok) return;

    db.collection("users")
      .doc(currentUser.uid)
      .collection("bookshelves")
      .doc(id)
      .delete()
      .then(() => {
        toast({
          title: `Deleted shelf "${name}"`,
          status: "info",
        });
      })
      .catch(() => {
        toast({ title: "Could not delete shelf", status: "error" });
      });
  };

  const handleRemoveFromShelf = async (entry: ShelfBookEntry) => {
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
    });
  };

  const renderShelfEntries = (entries: ShelfBookEntry[], shelf: ShelfType) => {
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
        <title>My Library · Bookify</title>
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
            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.serif}
              fontSize="sm"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              mt={1}
            >
              {isSyncing
                ? "Syncing your library from Cloud Firestore…"
                : `${shelfCounts.total} shelved editions · ${allFavourites.length} favourites`}
            </Text>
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
              { label: "Currently Reading", count: readingBooks.length },
              { label: "Want to Read", count: wantBooks.length },
              { label: "Finished", count: finishedBooks.length },
              { label: "Favourites", count: allFavourites.length },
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
                {allFavourites.length === 0 ? (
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
                    {allFavourites.map((snap) => (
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
                        </Box>

                        <Tooltip label="Remove from favourites">
                          <IconButton
                            aria-label="Remove favourite"
                            size="sm"
                            variant="ghost"
                            color={EDITORIAL_TOKENS.colors.accent}
                            icon={
                              <Icon
                                as={FiHeart}
                                fill={EDITORIAL_TOKENS.colors.accent}
                              />
                            }
                            onClick={() => handleRemoveFavourite(snap)}
                          />
                        </Tooltip>
                      </Flex>
                    ))}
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
            <Flex align="center" justify="space-between" mb={4}>
              <Heading
                as="h2"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize="xl"
                color={EDITORIAL_TOKENS.colors.ink}
              >
                Custom Cloud Bookshelves
              </Heading>
              <Button
                size="xs"
                variant="editorialOutline"
                leftIcon={<Icon as={FiPlus} />}
                onClick={onAddOpen}
              >
                Create Shelf
              </Button>
            </Flex>

            {cloudShelves.length === 0 ? (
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
                {cloudShelves.map((shelf) => (
                  <Flex
                    key={shelf.id}
                    as={NextLink}
                    href={`/bookshelves/shelve/${shelf.id}`}
                    align="center"
                    justify="space-between"
                    py={4}
                    px={2}
                    borderBottom="1px solid"
                    borderColor={EDITORIAL_TOKENS.colors.border}
                    transition="background-color 0.16s ease"
                    _hover={{ bg: EDITORIAL_TOKENS.colors.surface }}
                  >
                    <Box minW={0} pr={4}>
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
                        {shelf.bookCount || 0} books
                        {shelf.description || shelf.desc
                          ? ` · ${shelf.description || shelf.desc}`
                          : ""}
                      </Text>
                    </Box>

                    <HStack
                      spacing={1}
                      flexShrink={0}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                    >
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
                        onClick={() => deleteCloudShelf(shelf.id, shelf.name)}
                      />
                      <Icon
                        as={FiChevronRight}
                        color={EDITORIAL_TOKENS.colors.inkSubtle}
                      />
                    </HStack>
                  </Flex>
                ))}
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
