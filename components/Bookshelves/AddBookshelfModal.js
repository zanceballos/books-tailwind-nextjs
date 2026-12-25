import React, { useState, useEffect } from "react";
import {
  Box,
  Button,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  Input,
  Stack,
  Text,
} from "@chakra-ui/react";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { EditorialModalShell } from "../ui/ConfirmModal";

const AddBookshelfModal = ({ isOpen, onClose, addBookshelve }) => {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");

  useEffect(() => {
    if (isOpen) {
      setName("");
      setDesc("");
    }
  }, [isOpen]);

  const isInvalid = name.trim() === "" || desc.trim() === "";

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isInvalid) return;
    addBookshelve(name, desc);
    onClose();
  };

  return (
    <EditorialModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="add-bookshelf-title"
      maxW="440px"
    >
      <Box as="form" onSubmit={handleSubmit} p={{ base: 5, md: 6 }}>
        <Stack spacing={4}>
          <Box pr={6}>
            <Heading
              id="add-bookshelf-title"
              as="h2"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize="xl"
              color={EDITORIAL_TOKENS.colors.ink}
            >
              Create Cloud Bookshelf
            </Heading>
            <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted} mt={1}>
              Organize a themed collection synced to your account.
            </Text>
          </Box>

          <FormControl isRequired>
            <FormLabel
              fontSize="xs"
              fontWeight={600}
              color={EDITORIAL_TOKENS.colors.inkMuted}
            >
              Bookshelf Name
            </FormLabel>
            <Input
              placeholder="e.g. Autumn Rainy Reads"
              value={name}
              onChange={(e) => setName(e.target.value)}
              bg={EDITORIAL_TOKENS.colors.canvas}
            />
          </FormControl>

          <FormControl isRequired>
            <FormLabel
              fontSize="xs"
              fontWeight={600}
              color={EDITORIAL_TOKENS.colors.inkMuted}
            >
              Description
            </FormLabel>
            <Input
              placeholder="What brings these editions together?"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              bg={EDITORIAL_TOKENS.colors.canvas}
            />
          </FormControl>

          <HStack
            spacing={2.5}
            justify="flex-end"
            pt={3}
            borderTop="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            <Button variant="editorialOutline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="editorial"
              size="sm"
              isDisabled={isInvalid}
            >
              Create Shelf
            </Button>
          </HStack>
        </Stack>
      </Box>
    </EditorialModalShell>
  );
};

export default AddBookshelfModal;
