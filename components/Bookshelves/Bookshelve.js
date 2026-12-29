import React, { useState, useEffect } from "react";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  SimpleGrid,
  Stack,
  Text,
  Tooltip,
  useDisclosure,
} from "@chakra-ui/react";
import { FiArrowLeft, FiEdit2, FiSearch, FiTrash2 } from "react-icons/fi";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import { db } from "../../config/firebase";
import { useAuth } from "../../service/AuthService";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookCover } from "../BookUI/BookCover";
import { BookQuickActions } from "../BookUI/BookQuickActions";
import EditBookshelfModal from "./EditBookshelfModal";
import { EmptyShelfIllustration } from "../illustrations/EditorialIllustrations";
import { BookshelfPageSkeleton } from "../ui/FirestoreHydrationLoader";
import { FloatingIllustration } from "../motion/MotionPrimitives";
import { useEditorialToast } from "../ui/ToastProvider";
import { useConfirm } from "../ui/ConfirmModal";

const Bookshelve = () => {
  const [shelfData, setShelfData] = useState(null);
  const [shelveBooks, setShelveBooks] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingShelf, setLoadingShelf] = useState(true);

  const { currentUser } = useAuth();
  const toast = useEditorialToast();
  const confirm = useConfirm();
  const router = useRouter();
  const shelveid =
    typeof router.query.shelveid === "string" ? router.query.shelveid : null;

  const {
    isOpen: isEditOpen,
    onOpen: onEditOpen,
    onClose: onEditClose,
  } = useDisclosure();

  useEffect(() => {
    if (!currentUser || !db) {
      setShelfData(null);
      setShelveBooks([]);
      setLoadingShelf(false);
      return;
    }
    if (!router.isReady || !shelveid) return;

    let isMounted = true;
    setShelfData(null);
    setShelveBooks([]);
    setLoadingShelf(true);

    const p1 = db.collection("users")
      .doc(currentUser.uid)
      .collection("bookshelves")
      .doc(shelveid)
      .get()
      .then((doc) => {
        if (isMounted && doc.exists) {
          setShelfData({ id: doc.id, ...doc.data() });
        }
      })
      .catch((error) => {
        console.error("Error getting shelf document:", error);
      });

    const p2 = db.collection("users")
      .doc(currentUser.uid)
      .collection("bookshelves")
      .doc(shelveid)
      .collection("books")
      .get()
      .then((querySnapshot) => {
        if (!isMounted) return;
        const books = [];
        querySnapshot.forEach((doc) => {
          books.push({ bookid: doc.id, ...doc.data() });
        });
        setShelveBooks(books);
      })
      .catch((error) => {
        console.error("Error getting shelf books:", error);
      });

    Promise.allSettled([p1, p2]).finally(() => {
      if (isMounted) setLoadingShelf(false);
    });

    return () => {
      isMounted = false;
    };
  }, [router.isReady, shelveid, currentUser]);

  const updateBookshelve = async (shelfId, updatedData) => {
    if (!currentUser || !db) return;
    try {
      await db
        .collection("users")
        .doc(currentUser.uid)
        .collection("bookshelves")
        .doc(shelfId)
        .update(updatedData);
      setShelfData((prev) => ({ ...prev, ...updatedData }));
      toast({ title: "Shelf updated", status: "success" });
    } catch {
      toast({ title: "Error updating shelf", status: "error" });
    }
  };

  const removeBook = async (bookid) => {
    if (!currentUser || !db || !shelveid) return;
    const target = shelveBooks.find((b) => b.bookid === bookid);
    const bookTitle = target?.volumeInfo?.title || "this book";

    const ok = await confirm({
      title: "Remove from bookshelf?",
      description: `Remove "${bookTitle}" from ${shelfData?.name || "this shelf"}?`,
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;

    try {
      await db
        .collection("users")
        .doc(currentUser.uid)
        .collection("bookshelves")
        .doc(shelveid)
        .collection("books")
        .doc(bookid)
        .delete();

      await db
        .collection("users")
        .doc(currentUser.uid)
        .collection("bookshelves")
        .doc(shelveid)
        .update({
          bookCount: firebase.firestore.FieldValue.increment(-1),
        });

      setShelveBooks((prev) => prev.filter((b) => b.bookid !== bookid));
      toast({
        title: "Removed from shelf",
        description: bookTitle,
        status: "info",
        duration: 5000,
        action: target
          ? {
              label: "Undo",
              onClick: async () => {
                try {
                  const shelfRef = db
                    .collection("users")
                    .doc(currentUser.uid)
                    .collection("bookshelves")
                    .doc(shelveid);
                  await shelfRef.collection("books").doc(bookid).set(target);
                  await shelfRef.update({
                    bookCount: firebase.firestore.FieldValue.increment(1),
                  });
                  setShelveBooks((prev) => [target, ...prev]);
                } catch {
                  toast({ title: "Could not restore book", status: "error" });
                }
              },
            }
          : undefined,
      });
    } catch (error) {
      toast({
        title: "Error removing book",
        description: String(error),
        status: "error",
      });
    }
  };

  const deleteShelf = async () => {
    if (!currentUser || !db || !shelfData?.id) return;
    const count = shelveBooks.length;
    const ok = await confirm({
      title: `Delete "${shelfData.name || "this shelf"}"?`,
      description: `This permanently deletes this cloud bookshelf and its ${count} ${
        count === 1 ? "book" : "books"
      }.`,
      confirmLabel: "Delete Shelf",
      tone: "danger",
    });
    if (!ok) return;

    try {
      await db
        .collection("users")
        .doc(currentUser.uid)
        .collection("bookshelves")
        .doc(shelfData.id)
        .delete();
      toast({ title: "Bookshelf deleted", status: "info" });
      router.push("/bookshelves/all");
    } catch {
      toast({ title: "Error deleting bookshelf", status: "error" });
    }
  };

  const booksDisplay = shelveBooks.filter((book) => {
    if (!searchQuery.trim()) return true;
    const title = book.volumeInfo?.title || "";
    return title.toLowerCase().includes(searchQuery.toLowerCase());
  });

  if (loadingShelf && !shelfData) {
    return <BookshelfPageSkeleton />;
  }

  return (
    <Stack spacing={7}>
      <Flex align="center" justify="space-between" gap={3} flexWrap="wrap">
        <Button
          size="sm"
          variant="editorialOutline"
          leftIcon={<Icon as={FiArrowLeft} />}
          onClick={() => router.push("/bookshelves/all")}
        >
          Back to Library
        </Button>

        <HStack spacing={2}>
          <Button
            size="sm"
            variant="editorialOutline"
            leftIcon={<Icon as={FiEdit2} boxSize={3.5} />}
            onClick={onEditOpen}
          >
            Edit Shelf
          </Button>
          <Button
            size="sm"
            variant="editorialDanger"
            leftIcon={<Icon as={FiTrash2} boxSize={3.5} />}
            onClick={deleteShelf}
          >
            Delete Shelf
          </Button>
        </HStack>
      </Flex>

      {/* Open Editorial Shelf Header */}
      <Box pb={6} borderBottom="1px solid" borderColor={EDITORIAL_TOKENS.colors.border}>
        <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted} mb={1}>
          Cloud Bookshelf · {shelveBooks.length}{" "}
          {shelveBooks.length === 1 ? "book" : "books"}
        </Text>
        <Heading
          as="h1"
          fontFamily={EDITORIAL_TOKENS.fonts.display}
          fontSize={{ base: "2xl", md: "4xl" }}
          color={EDITORIAL_TOKENS.colors.ink}
        >
          {shelfData?.name || "Loading shelf…"}
        </Heading>
        {(shelfData?.description || shelfData?.desc) && (
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.serif}
            fontSize="md"
            color={EDITORIAL_TOKENS.colors.inkMuted}
            mt={2}
          >
            {shelfData.description || shelfData.desc}
          </Text>
        )}

        <InputGroup size="md" mt={5} maxW="420px">
          <InputLeftElement pointerEvents="none">
            <Icon as={FiSearch} color={EDITORIAL_TOKENS.colors.inkMuted} />
          </InputLeftElement>
          <Input
            placeholder="Filter books in this shelf..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            bg={EDITORIAL_TOKENS.colors.surfaceElevated}
            borderRadius="12px"
          />
        </InputGroup>
      </Box>

      {/* Books Grid */}
      {booksDisplay.length === 0 ? (
        <Flex
          direction="column"
          align="center"
          justify="center"
          borderBottom="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
          py={12}
          px={6}
          textAlign="center"
        >
          <FloatingIllustration amplitude={5} duration={5.2} mb={3}>
            <EmptyShelfIllustration width={196} height={146} />
          </FloatingIllustration>
          <Heading
            as="h2"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize="xl"
            mb={1.5}
          >
            This shelf is empty
          </Heading>
          <Text fontSize="sm" color={EDITORIAL_TOKENS.colors.inkMuted}>
            Add books from any book details page using the bookshelf icon.
          </Text>
        </Flex>
      ) : (
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
          {booksDisplay.map((book) => {
            const title = book.volumeInfo?.title || "Untitled";
            const authors = book.volumeInfo?.authors || [];
            const cover = book.volumeInfo?.imageLinks?.thumbnail
              ?.replace("http:", "https:")
              ?.replace("&edge=curl", "");

            const rawId =
              typeof (book.id || book.bookid) === "string"
                ? (book.id || book.bookid).trim()
                : "";
            const detailHref =
              rawId &&
              !["undefined", "null", "nan"].includes(rawId.toLowerCase())
                ? `/books/details/${encodeURIComponent(rawId)}`
                : null;

            return (
              <Flex
                key={book.bookid || book.id}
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
                  as={detailHref ? NextLink : undefined}
                  href={detailHref || undefined}
                >
                  <BookCover
                    src={cover}
                    title={title}
                    authors={authors}
                    size="sm"
                    width="74px"
                  />
                </Box>

                <Box flex={1} minW={0}>
                  <Text
                    as={detailHref ? NextLink : undefined}
                    href={detailHref || undefined}
                    fontFamily={EDITORIAL_TOKENS.fonts.display}
                    fontWeight={600}
                    color={EDITORIAL_TOKENS.colors.ink}
                    noOfLines={2}
                    _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
                  >
                    {title}
                  </Text>
                  <Text
                    fontSize="xs"
                    color={EDITORIAL_TOKENS.colors.inkMuted}
                    noOfLines={1}
                    mt={0.5}
                  >
                    {authors.join(", ") || "Editorial Edition"}
                  </Text>
                  <Box mt={2}>
                    <BookQuickActions
                      book={book}
                      alwaysVisible
                      removeLabel="Remove from shelf"
                      onRemove={() => removeBook(book.bookid)}
                    />
                  </Box>
                </Box>
              </Flex>
            );
          })}
        </SimpleGrid>
      )}

      <EditBookshelfModal
        isOpen={isEditOpen}
        onClose={onEditClose}
        updateBookshelve={updateBookshelve}
        currentShelf={shelfData}
      />
    </Stack>
  );
};

export default Bookshelve;
