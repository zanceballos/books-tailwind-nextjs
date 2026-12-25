import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  IconButton,
  NumberInput,
  NumberInputField,
  Slider,
  SliderFilledTrack,
  SliderThumb,
  SliderTrack,
  Stack,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import type { Book } from "../../lib/googleBooks";
import {
  calculateBookProgress,
  useReaderStore,
  type BookNoteType,
} from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { ReadingRhythmIllustration } from "../illustrations/EditorialIllustrations";
import { useEditorialToast } from "../ui/ToastProvider";
import { useConfirm } from "../ui/ConfirmModal";

export interface ReadingTrackerNotesProps {
  book: Book;
}

/**
 * Personal Reading Progress slider, live finish-date calculator,
 * and Literata-styled Quotes & Notes journal attached to this book.
 */
export function ReadingTrackerNotes({ book }: ReadingTrackerNotesProps) {
  const {
    isAuthenticated,
    getShelfEntry,
    updateProgress,
    dailyPagesPace,
    markTodayRead,
    getNotesForBook,
    addBookNote,
    deleteBookNote,
    promptSignIn,
  } = useReaderStore();
  const toast = useEditorialToast();
  const confirm = useConfirm();

  const entry = getShelfEntry(book.id);
  const notes = getNotesForBook(book.id);

  const totalPages = entry?.progress.totalPages ?? book.pageCount ?? 300;
  const storedPage = entry?.progress.currentPage ?? 0;

  const [sliderPage, setSliderPage] = useState<number>(storedPage);
  const [noteContent, setNoteContent] = useState("");
  const [noteType, setNoteType] = useState<BookNoteType>("quote");
  const [notePage, setNotePage] = useState<string>("");

  useEffect(() => {
    setSliderPage(storedPage);
  }, [storedPage]);

  const progress = calculateBookProgress(
    sliderPage,
    totalPages,
    dailyPagesPace
  );

  const commitPageChange = (nextPage: number) => {
    const safePage = Math.max(0, Math.min(totalPages, Math.floor(nextPage)));
    if (!isAuthenticated) {
      setSliderPage(storedPage);
      promptSignIn();
      return;
    }
    const ok = updateProgress(book.id, safePage, totalPages, book);
    if (!ok) {
      setSliderPage(storedPage);
      return;
    }
    if (safePage > storedPage) {
      markTodayRead(safePage - storedPage);
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = noteContent.trim();
    if (!cleaned) return;
    if (!isAuthenticated) {
      promptSignIn();
      return;
    }
    const parsedPage = notePage ? Number.parseInt(notePage, 10) : null;
    const saved = addBookNote(book.id, cleaned, {
      type: noteType,
      pageNumber: Number.isFinite(parsedPage) ? parsedPage : null,
      book,
    });
    if (!saved) return;
    setNoteContent("");
    setNotePage("");
    toast({
      title: noteType === "quote" ? "Quote saved" : "Note saved",
      status: "success",
      duration: 2000,
    });
  };

  const handleDeleteNote = async (noteId: string, type: BookNoteType) => {
    const confirmed = await confirm({
      title: type === "quote" ? "Remove saved quote?" : "Remove margin note?",
      description: "This entry will be removed from your synced notebook.",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!confirmed) return;
    if (!deleteBookNote(noteId)) return;
    toast({
      title: type === "quote" ? "Quote removed" : "Note removed",
      status: "info",
      duration: 2000,
    });
  };

  return (
    <Box
      pt={6}
      borderTop="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
    >
      {/* Reading Progress & Finish-Date Estimator */}
      <Flex
        align={{ base: "flex-start", sm: "baseline" }}
        justify="space-between"
        direction={{ base: "column", sm: "row" }}
        gap={2}
        mb={4}
      >
        <Box>
          <Heading
            as="h2"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize="xl"
            color={EDITORIAL_TOKENS.colors.ink}
          >
            Reading Progress
          </Heading>
          <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted} mt={1}>
            {progress.formattedFinishDate && progress.remainingPages !== 0 ? (
              <>
                At{" "}
                <Text
                  as="span"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.ink}
                >
                  {dailyPagesPace} pages/day
                </Text>
                , finish by{" "}
                <Text
                  as="span"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.accent}
                >
                  {progress.formattedFinishDate}
                </Text>{" "}
                ({progress.daysRemaining} days left)
              </>
            ) : progress.percentage === 100 ? (
              "Completed. Great reading."
            ) : (
              "Move the slider to log your current page."
            )}
          </Text>
        </Box>

        <Text
          fontSize="sm"
          fontWeight={600}
          color={EDITORIAL_TOKENS.colors.accent}
        >
          {progress.percentage}% complete
        </Text>
      </Flex>

      <Flex align="center" gap={4}>
        <Slider
          aria-label="Current page progress"
          min={0}
          max={totalPages}
          value={sliderPage}
          onChange={(val) => {
            if (!isAuthenticated) {
              promptSignIn();
              return;
            }
            setSliderPage(val);
          }}
          onChangeEnd={commitPageChange}
          flex={1}
        >
          <SliderTrack
            bg={EDITORIAL_TOKENS.colors.surface}
            h="8px"
            borderRadius="full"
          >
            <SliderFilledTrack bg={EDITORIAL_TOKENS.colors.accent} />
          </SliderTrack>
          <SliderThumb
            boxSize={5}
            bg={EDITORIAL_TOKENS.colors.surfaceElevated}
            border="2px solid"
            borderColor={EDITORIAL_TOKENS.colors.accent}
          />
        </Slider>

        <HStack spacing={1.5} flexShrink={0}>
          <NumberInput
            size="sm"
            w="74px"
            min={0}
            max={totalPages}
            value={sliderPage}
            onChange={(_, val) => {
              if (!Number.isFinite(val)) return;
              if (!isAuthenticated) {
                promptSignIn();
                return;
              }
              setSliderPage(val);
              commitPageChange(val);
            }}
          >
            <NumberInputField textAlign="center" borderRadius="md" px={2} />
          </NumberInput>
          <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
            / {totalPages} pp
          </Text>
        </HStack>
      </Flex>

      {/* Quotes & Notes */}
      <Box
        mt={8}
        pt={6}
        borderTop="1px solid"
        borderColor={EDITORIAL_TOKENS.colors.border}
      >
        <Flex align="baseline" justify="space-between" mb={4}>
          <Heading
            as="h2"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize="xl"
            color={EDITORIAL_TOKENS.colors.ink}
          >
            Quotes &amp; Margin Notes
          </Heading>
          <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
            {notes.length} {notes.length === 1 ? "entry" : "entries"}
          </Text>
        </Flex>

        <Box as="form" onSubmit={handleAddNote} mb={6}>
          <Flex
            align="center"
            justify="space-between"
            gap={2}
            mb={2.5}
            flexWrap="wrap"
          >
            <HStack spacing={4}>
              {(["quote", "note"] as const).map((kind) => {
                const active = noteType === kind;
                return (
                  <Button
                    key={kind}
                    type="button"
                    variant="unstyled"
                    size="xs"
                    pb={1}
                    fontSize="xs"
                    fontWeight={active ? 600 : 500}
                    color={
                      active
                        ? EDITORIAL_TOKENS.colors.accent
                        : EDITORIAL_TOKENS.colors.inkMuted
                    }
                    borderBottom="2px solid"
                    borderColor={
                      active ? EDITORIAL_TOKENS.colors.accent : "transparent"
                    }
                    borderRadius="0"
                    onClick={() => setNoteType(kind)}
                  >
                    {kind === "quote" ? "Quote" : "Margin Note"}
                  </Button>
                );
              })}
            </HStack>

            <HStack spacing={2}>
              <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
                Page (optional)
              </Text>
              <NumberInput
                size="xs"
                w="68px"
                min={1}
                max={totalPages}
                value={notePage}
                onChange={(val) => setNotePage(val)}
              >
                <NumberInputField placeholder="p." borderRadius="md" />
              </NumberInput>
            </HStack>
          </Flex>

          <Textarea
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
            maxLength={2000}
            placeholder={
              noteType === "quote"
                ? "Save a passage worth revisiting…"
                : "Jot a thought, reflection, or theme…"
            }
            fontFamily={EDITORIAL_TOKENS.fonts.serif}
            fontSize="sm"
            rows={3}
            borderRadius="12px"
            bg={EDITORIAL_TOKENS.colors.surfaceElevated}
          />

          <Flex justify="flex-end" mt={2.5}>
            <Button
              type="submit"
              size="sm"
              variant="editorial"
              leftIcon={<Icon as={FiPlus} boxSize={3.5} />}
              isDisabled={!noteContent.trim()}
            >
              Save {noteType === "quote" ? "Quote" : "Note"}
            </Button>
          </Flex>
        </Box>

        {notes.length === 0 ? (
          <Flex
            direction={{ base: "column", sm: "row" }}
            align="center"
            gap={4}
            borderTop="1px solid"
            borderBottom="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
            py={5}
          >
            <ReadingRhythmIllustration width={110} height={86} />
            <Box textAlign={{ base: "center", sm: "left" }}>
              <Text
                fontSize="sm"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.ink}
              >
                Your margin notebook is ready
              </Text>
              <Text
                fontSize="xs"
                color={EDITORIAL_TOKENS.colors.inkMuted}
                mt={0.5}
              >
                {isAuthenticated
                  ? "Save memorable passages or chapter reflections above. Everything syncs privately to your Bookify account."
                  : "Sign in to save memorable passages and chapter reflections synced across all your devices."}
              </Text>
            </Box>
          </Flex>
        ) : (
          <Stack
            spacing={0}
            borderTop="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            {notes.map((item) => {
              const dateLabel = new Date(item.createdAt).toLocaleDateString(
                "en-US",
                {
                  month: "short",
                  day: "numeric",
                }
              );
              const metaParts = [
                item.type === "quote" ? "Quote" : "Note",
                item.pageNumber ? `p. ${item.pageNumber}` : null,
                dateLabel,
              ].filter(Boolean);

              return (
                <Box
                  key={item.id}
                  py={4}
                  borderBottom="1px solid"
                  borderColor={EDITORIAL_TOKENS.colors.border}
                >
                  <Flex justify="space-between" align="flex-start" gap={3}>
                    <Text
                      fontFamily={EDITORIAL_TOKENS.fonts.serif}
                      fontStyle={item.type === "quote" ? "italic" : "normal"}
                      fontSize="15px"
                      lineHeight="1.78"
                      color={EDITORIAL_TOKENS.colors.ink}
                      whiteSpace="pre-line"
                    >
                      {item.type === "quote"
                        ? `“${item.content}”`
                        : item.content}
                    </Text>

                    <IconButton
                      aria-label="Delete note"
                      size="xs"
                      variant="ghost"
                      color={EDITORIAL_TOKENS.colors.inkSubtle}
                      _hover={{ color: EDITORIAL_TOKENS.colors.danger }}
                      icon={<Icon as={FiTrash2} boxSize={3.5} />}
                      onClick={() => handleDeleteNote(item.id, item.type)}
                    />
                  </Flex>

                  <Text
                    mt={2}
                    fontSize="11px"
                    color={EDITORIAL_TOKENS.colors.inkMuted}
                  >
                    {metaParts.join(" · ")}
                  </Text>
                </Box>
              );
            })}
          </Stack>
        )}
      </Box>
    </Box>
  );
}

export default ReadingTrackerNotes;
