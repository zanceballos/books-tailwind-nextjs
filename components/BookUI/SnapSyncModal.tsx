import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  Image,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  NumberInput,
  NumberInputField,
  Stack,
  Text,
  useDisclosure,
} from "@chakra-ui/react";
import { FiCamera, FiCheck, FiUpload } from "react-icons/fi";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { useEditorialToast } from "../ui/ToastProvider";

export interface SnapSyncTriggerProps {
  bookTitle: string;
  currentPage: number;
  totalPages: number | null;
  onSyncPage: (page: number) => void;
  size?: "xs" | "sm";
}

/**
 * Lightweight "Snap & Sync" physical-book page logger.
 * Previews a chosen/snapped photo locally (revoking object URLs cleanly),
 * pings the pluggable `/api/books/snap-sync` stub, and provides an instant
 * manual page-number confirmation fallback.
 */
export function SnapSyncTrigger({
  bookTitle,
  currentPage,
  totalPages,
  onSyncPage,
  size = "xs",
}: SnapSyncTriggerProps) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useEditorialToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pageDraft, setPageDraft] = useState<string>(String(currentPage));
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPageDraft(String(currentPage));
      setStatusNote(null);
    } else if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, currentPage]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextUrl = URL.createObjectURL(file);
    setPreviewUrl(nextUrl);
    setChecking(true);
    setStatusNote(null);

    try {
      const res = await fetch("/api/books/snap-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, size: file.size }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        detectedPage?: number | null;
        message?: string;
      };
      if (typeof json.detectedPage === "number" && json.detectedPage > 0) {
        setPageDraft(String(json.detectedPage));
      }
      setStatusNote(
        json.message || "Photo ready — type the page number you see to sync."
      );
    } catch {
      setStatusNote("Photo preview ready — enter the page number below to sync.");
    } finally {
      setChecking(false);
    }
  };

  const handleConfirm = () => {
    const parsed = Number.parseInt(pageDraft, 10);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const finalPage = totalPages ? Math.min(parsed, totalPages) : parsed;
    onSyncPage(finalPage);
    toast({
      title: "Page synced",
      description: `"${bookTitle}" updated to page ${finalPage}.`,
      status: "success",
      icon: "jawa",
      duration: 2400,
    });
    onClose();
  };

  return (
    <>
      <Button
        type="button"
        size={size}
        variant="editorialOutline"
        leftIcon={<Icon as={FiCamera} boxSize={3} />}
        onClick={onOpen}
      >
        Sync from Photo
      </Button>

      <Modal isOpen={isOpen} onClose={onClose} isCentered size="sm" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent maxH="88dvh" mx={3}>
          <ModalHeader fontFamily={EDITORIAL_TOKENS.fonts.display} fontSize="lg">
            Snap &amp; Sync Page
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Stack spacing={4}>
              <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
                Snap or upload the corner of your physical page in{" "}
                <Text as="span" fontWeight={600} color={EDITORIAL_TOKENS.colors.ink}>
                  {bookTitle}
                </Text>
                .
              </Text>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: "none" }}
                onChange={handleFileChange}
              />

              {previewUrl ? (
                <Box
                  borderRadius="12px"
                  overflow="hidden"
                  border="1px solid"
                  borderColor={EDITORIAL_TOKENS.colors.border}
                  bg={EDITORIAL_TOKENS.colors.surface}
                >
                  <Image
                    src={previewUrl}
                    alt="Selected book page preview"
                    maxH="180px"
                    w="100%"
                    objectFit="cover"
                  />
                </Box>
              ) : (
                <Flex
                  direction="column"
                  align="center"
                  justify="center"
                  gap={2}
                  p={6}
                  borderRadius="12px"
                  border="1.5px dashed"
                  borderColor={EDITORIAL_TOKENS.colors.borderStrong}
                  bg={EDITORIAL_TOKENS.colors.surface}
                  cursor="pointer"
                  onClick={() => fileRef.current?.click()}
                >
                  <Icon as={FiUpload} boxSize={5} color={EDITORIAL_TOKENS.colors.accent} />
                  <Text fontSize="xs" fontWeight={600} color={EDITORIAL_TOKENS.colors.ink}>
                    Take Photo or Choose Image
                  </Text>
                </Flex>
              )}

              {checking && (
                <Text fontSize="xs" fontStyle="italic" color={EDITORIAL_TOKENS.colors.inkMuted}>
                  Checking page photo&hellip;
                </Text>
              )}
              {statusNote && (
                <Text
                  fontSize="11px"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  bg={EDITORIAL_TOKENS.colors.surface}
                  p={2.5}
                  borderRadius="10px"
                >
                  {statusNote}
                </Text>
              )}

              <Box>
                <Text fontSize="xs" fontWeight={600} mb={1.5}>
                  Confirm Page Number{totalPages ? ` (of ${totalPages})` : ""}
                </Text>
                <NumberInput
                  size="sm"
                  min={0}
                  max={totalPages ?? 99999}
                  value={pageDraft}
                  onChange={(val) => setPageDraft(val)}
                >
                  <NumberInputField borderRadius="md" placeholder="e.g. 142" />
                </NumberInput>
              </Box>
            </Stack>
          </ModalBody>
          <ModalFooter>
            <HStack spacing={2}>
              {previewUrl && (
                <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}>
                  Retake
                </Button>
              )}
              <Button
                size="sm"
                variant="editorial"
                leftIcon={<Icon as={FiCheck} boxSize={3.5} />}
                onClick={handleConfirm}
              >
                Save Page
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}

export default SnapSyncTrigger;
