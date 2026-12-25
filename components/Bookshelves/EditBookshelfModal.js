import React, { useState, useEffect } from "react";
import {
  Box,
  Button,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  Image,
  Input,
  Stack,
  Text,
} from "@chakra-ui/react";
import { uploadToCloudinary } from "../../config/uploadShelveImg";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { EditorialModalShell } from "../ui/ConfirmModal";

const EditBookshelfModal = ({
  isOpen,
  onClose,
  currentShelf,
  updateBookshelve,
}) => {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (isOpen && currentShelf) {
      setName(currentShelf.name || "");
      setDesc(currentShelf.description || currentShelf.desc || "");
      setPreviewUrl(
        currentShelf.coverImage && currentShelf.coverImage !== "default"
          ? currentShelf.coverImage
          : ""
      );
      setSelectedFile(null);
    }
  }, [isOpen, currentShelf]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const isInvalid = name.trim() === "" || desc.trim() === "";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentShelf?.id || isInvalid) return;
    setIsUploading(true);

    try {
      let finalImageUrl =
        currentShelf.coverImage && currentShelf.coverImage !== "default"
          ? currentShelf.coverImage
          : null;

      if (selectedFile) {
        const uploadedUrl = await uploadToCloudinary(selectedFile);
        if (uploadedUrl) finalImageUrl = uploadedUrl;
      }

      await updateBookshelve(currentShelf.id, {
        name: name.trim(),
        description: desc.trim(),
        coverImage: finalImageUrl,
      });

      onClose();
    } catch (error) {
      console.error("Failed to update shelf", error);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <EditorialModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="edit-bookshelf-title"
      maxW="480px"
    >
      <Box as="form" onSubmit={handleSubmit} p={{ base: 5, md: 6 }}>
        <Stack spacing={4}>
          <Heading
            id="edit-bookshelf-title"
            as="h2"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize="xl"
            color={EDITORIAL_TOKENS.colors.ink}
            pr={6}
          >
            Edit Bookshelf
          </Heading>

          <FormControl isRequired>
            <FormLabel
              fontSize="xs"
              fontWeight={600}
              color={EDITORIAL_TOKENS.colors.inkMuted}
            >
              Bookshelf Name
            </FormLabel>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Late Night Thrillers"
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
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="What is this bookshelf about?"
              bg={EDITORIAL_TOKENS.colors.canvas}
            />
          </FormControl>

          <FormControl>
            <FormLabel
              fontSize="xs"
              fontWeight={600}
              color={EDITORIAL_TOKENS.colors.inkMuted}
            >
              Cover Image (optional)
            </FormLabel>

            {previewUrl && (
              <Box
                mb={3}
                borderRadius="md"
                overflow="hidden"
                border="1px solid"
                borderColor={EDITORIAL_TOKENS.colors.border}
                w="90px"
                h="120px"
              >
                <Image
                  src={previewUrl}
                  alt="Shelf preview"
                  objectFit="cover"
                  w="100%"
                  h="100%"
                />
              </Box>
            )}

            <Input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              p={1}
              variant="unstyled"
              fontSize="xs"
            />
            <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted} mt={1}>
              Leave empty to keep the current cover.
            </Text>
          </FormControl>

          <HStack
            spacing={2.5}
            justify="flex-end"
            pt={3}
            borderTop="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            <Button
              variant="editorialOutline"
              size="sm"
              onClick={onClose}
              isDisabled={isUploading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="editorial"
              size="sm"
              isLoading={isUploading}
              isDisabled={isInvalid}
              loadingText="Saving..."
            >
              Save Changes
            </Button>
          </HStack>
        </Stack>
      </Box>
    </EditorialModalShell>
  );
};

export default EditBookshelfModal;
