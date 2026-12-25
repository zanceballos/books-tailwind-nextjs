import React, { useEffect, useState } from "react";
import NextLink from "next/link";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  Spacer,
  Stack,
  Text,
  VStack,
} from "@chakra-ui/react";
import { FiChevronRight } from "react-icons/fi";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import { db } from "../../config/firebase";
import { useAuth } from "../../service/AuthService";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { EditorialModalShell } from "../ui/ConfirmModal";
import { useEditorialToast } from "../ui/ToastProvider";

/**
 * @param {{
 *   isOpen: boolean;
 *   onClose: () => void;
 *   shelfs?: any[];
 *   addBookToShelf?: (shelfId: string) => void;
 *   book?: any;
 * }} props
 */
const AddToShelveModal = ({
  isOpen,
  onClose,
  shelfs: externalShelfs,
  addBookToShelf: externalAddBookToShelf,
  book,
}) => {
  const { currentUser } = useAuth();
  const toast = useEditorialToast();
  const [loadedShelves, setLoadedShelves] = useState([]);

  useEffect(() => {
    if (!isOpen || externalShelfs || !currentUser || !db) return;
    let active = true;
    db.collection("users")
      .doc(currentUser.uid)
      .collection("bookshelves")
      .get()
      .then((snap) => {
        if (!active) return;
        setLoadedShelves(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen, externalShelfs, currentUser]);

  const shelves = externalShelfs ?? loadedShelves;

  const handleAdd = async (shelfId) => {
    if (externalAddBookToShelf) {
      externalAddBookToShelf(shelfId);
      return;
    }
    if (!currentUser || !db || !book?.id) return;

    try {
      const shelfRef = db
        .collection("users")
        .doc(currentUser.uid)
        .collection("bookshelves")
        .doc(shelfId);

      await shelfRef
        .collection("books")
        .doc(book.id)
        .set({
          ...book,
          addedAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

      await shelfRef.update({
        bookCount: firebase.firestore.FieldValue.increment(1),
      });

      toast({
        title: "Added to cloud bookshelf",
        description: book.volumeInfo?.title || "Book saved",
        status: "success",
      });
      onClose();
    } catch (error) {
      console.error("Failed to add book to cloud shelf:", error);
      toast({
        title: "Could not add to bookshelf",
        status: "error",
      });
    }
  };

  return (
    <EditorialModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="add-to-shelf-title"
      maxW="480px"
    >
      <Stack spacing={4} p={{ base: 5, md: 6 }}>
        <Heading
          id="add-to-shelf-title"
          as="h2"
          fontFamily={EDITORIAL_TOKENS.fonts.display}
          fontSize="xl"
          color={EDITORIAL_TOKENS.colors.ink}
          pr={6}
        >
          Add to Cloud Bookshelf
        </Heading>

        {shelves.length === 0 ? (
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.serif}
            color={EDITORIAL_TOKENS.colors.inkMuted}
            fontSize="sm"
            py={5}
            textAlign="center"
          >
            You have not created any cloud bookshelves yet. Create one in My
            Library to organize themed collections.
          </Text>
        ) : (
          <VStack
            spacing={0}
            align="stretch"
            borderTop="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            {shelves.map((shelf) => (
              <Flex
                key={shelf.id}
                as="button"
                type="button"
                onClick={() => handleAdd(shelf.id)}
                align="center"
                w="full"
                py={3.5}
                px={2}
                borderBottom="1px solid"
                borderColor={EDITORIAL_TOKENS.colors.border}
                transition="background-color 0.16s ease"
                _hover={{ bg: EDITORIAL_TOKENS.colors.surface }}
                textAlign="left"
              >
                <Box flex={1} minW={0}>
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.display}
                    fontWeight={600}
                    fontSize="md"
                    color={EDITORIAL_TOKENS.colors.ink}
                  >
                    {shelf.name}
                  </Text>
                  <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
                    {shelf.bookCount || 0} books
                  </Text>
                </Box>
                <Spacer />
                <Icon
                  as={FiChevronRight}
                  color={EDITORIAL_TOKENS.colors.inkSubtle}
                />
              </Flex>
            ))}
          </VStack>
        )}

        <HStack
          spacing={2.5}
          justify="flex-end"
          pt={2}
          borderTop={shelves.length === 0 ? "1px solid" : "none"}
          borderColor={EDITORIAL_TOKENS.colors.border}
        >
          <Button variant="editorialOutline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button
            as={NextLink}
            href="/bookshelves/all"
            variant="editorial"
            size="sm"
            onClick={onClose}
          >
            Manage Shelves
          </Button>
        </HStack>
      </Stack>
    </EditorialModalShell>
  );
};

export default AddToShelveModal;
