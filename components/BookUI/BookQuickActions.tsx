import React, { useMemo, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Divider,
  HStack,
  Icon,
  IconButton,
  Input,
  NumberInput,
  NumberInputField,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  Portal,
  Stack,
  Text,
  Tooltip,
  VStack,
} from "@chakra-ui/react";
import {
  FiBookOpen,
  FiBookmark,
  FiCheck,
  FiFolderPlus,
  FiHeart,
  FiLayers,
  FiTrash2,
} from "react-icons/fi";
import {
  normalizeGoogleBook,
  toBookSnapshot,
  type Book,
  type BookSnapshot,
  type RawGoogleVolume,
} from "../../lib/googleBooks";
import { useReaderStore, type ShelfType } from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { useEditorialToast } from "../ui/ToastProvider";

export interface BookQuickActionsProps {
  /** Accepts normalized Book, BookSnapshot, or legacy raw Google volume */
  book: Book | BookSnapshot | RawGoogleVolume | null | undefined;
  /** Keep bar always visible (touch / mobile / list views) instead of hover-reveal */
  alwaysVisible?: boolean;
  /** Optional context-aware remove action (e.g., "Remove from shelf") */
  removeLabel?: string;
  onRemove?: () => void;
  /** Compact icon-only styling for cover overlays */
  variant?: "overlay" | "inline";
  /** Stop click propagation so card preview handlers don't fire */
  stopPropagation?: boolean;
  /** Show inline Log Pages trigger (defaults to true) */
  showLogPages?: boolean;
}

const STATUS_OPTIONS: Array<{ key: ShelfType; label: string }> = [
  { key: "want-to-read", label: "Want to Read" },
  { key: "reading", label: "Currently Reading" },
  { key: "finished", label: "Finished" },
];

function coerceBookSnapshot(
  input: Book | BookSnapshot | RawGoogleVolume | null | undefined
): BookSnapshot | null {
  if (!input || typeof input !== "object") return null;
  if ("coverUrl" in input && typeof input.id === "string" && input.id.trim()) {
    if ("description" in input) {
      return toBookSnapshot(input as Book);
    }
    return input as BookSnapshot;
  }
  const normalized = normalizeGoogleBook(input as RawGoogleVolume);
  return normalized ? toBookSnapshot(normalized) : null;
}

/**
 * Shared 1-2 click quick-action bar used across BookCard, legacy cards,
 * Favourites, custom bookshelves, and QuickPreviewDrawer.
 */
export function BookQuickActions({
  book,
  alwaysVisible = false,
  removeLabel,
  onRemove,
  variant = "inline",
  stopPropagation = true,
  showLogPages = true,
}: BookQuickActionsProps) {
  const snapshot = useMemo(() => coerceBookSnapshot(book), [book]);
  const {
    isAuthenticated,
    addToShelf,
    removeFromShelf,
    getShelfEntry,
    toggleFavourite,
    isFavourite,
    updateProgress,
    markTodayRead,
    customShelves,
    getCustomShelfIdsForBook,
    createCustomShelf,
    toggleBookInCustomShelf,
    promptSignIn,
  } = useReaderStore();
  const toast = useEditorialToast();

  const [newShelfName, setNewShelfName] = useState("");
  const [creatingShelf, setCreatingShelf] = useState(false);
  const [draftPage, setDraftPage] = useState("");
  const [draftTotal, setDraftTotal] = useState("");

  if (!snapshot) return null;

  const entry = getShelfEntry(snapshot.id);
  const activeShelf = entry?.shelf ?? null;
  const favourited = isFavourite(snapshot.id);
  const memberShelfIds = getCustomShelfIdsForBook(snapshot.id);
  const currentPage = entry?.progress.currentPage ?? 0;
  const totalPages = entry?.progress.totalPages ?? snapshot.pageCount ?? null;

  const stop = (e: React.SyntheticEvent) => {
    if (stopPropagation) e.stopPropagation();
  };

  const handleToggleFav = (e: React.MouseEvent) => {
    stop(e);
    const added = toggleFavourite(snapshot);
    if (added === null) return;
    toast({
      title: added ? "Added to Favourites" : "Removed from Favourites",
      description: snapshot.title,
      status: added ? "success" : "info",
      duration: added ? 2200 : 4500,
      action: added
        ? undefined
        : {
            label: "Undo",
            onClick: () => {
              toggleFavourite(snapshot);
            },
          },
    });
  };

  const handleStatusChange = (shelf: ShelfType) => {
    if (!isAuthenticated) {
      promptSignIn();
      return;
    }
    const prevShelf = activeShelf;
    if (activeShelf === shelf) {
      if (!removeFromShelf(snapshot.id)) return;
      toast({
        title: "Removed from shelf",
        description: snapshot.title,
        status: "info",
        duration: 4500,
        action: prevShelf
          ? {
              label: "Undo",
              onClick: () => {
                addToShelf(snapshot, prevShelf);
              },
            }
          : undefined,
      });
      return;
    }
    if (!addToShelf(snapshot, shelf)) return;
    const label =
      STATUS_OPTIONS.find((o) => o.key === shelf)?.label || "shelf";
    toast({
      title: `Moved to ${label}`,
      description: snapshot.title,
      status: "success",
      duration: 2400,
    });
  };

  const handleToggleCustomShelf = async (shelfId: string, shelfName: string) => {
    const added = await toggleBookInCustomShelf(shelfId, snapshot);
    if (added === null) return;
    toast({
      title: added ? `Added to ${shelfName}` : `Removed from ${shelfName}`,
      description: snapshot.title,
      status: added ? "success" : "info",
      duration: added ? 2200 : 4500,
      action: added
        ? undefined
        : {
            label: "Undo",
            onClick: () => {
              toggleBookInCustomShelf(shelfId, snapshot);
            },
          },
    });
  };

  const handleCreateAndAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newShelfName.trim();
    if (!clean || creatingShelf) return;
    setCreatingShelf(true);
    try {
      const shelfId = await createCustomShelf(clean);
      if (shelfId) {
        await toggleBookInCustomShelf(shelfId, snapshot);
        setNewShelfName("");
        toast({
          title: `Created "${clean}" & added book`,
          description: snapshot.title,
          status: "success",
          duration: 2600,
        });
      }
    } finally {
      setCreatingShelf(false);
    }
  };

  const commitProgress = (nextPage: number, nextTotal?: number | null, onClose?: () => void) => {
    const resolvedTotal =
      nextTotal !== undefined ? nextTotal : totalPages ?? null;
    const safeTotal =
      resolvedTotal && resolvedTotal > 0 ? Math.floor(resolvedTotal) : null;
    const clampedPage = Math.max(
      0,
      safeTotal ? Math.min(Math.floor(nextPage), safeTotal) : Math.floor(nextPage)
    );
    if (!updateProgress(snapshot.id, clampedPage, safeTotal, snapshot)) {
      return;
    }
    if (clampedPage > currentPage) {
      markTodayRead(clampedPage - currentPage);
    }
    const done = Boolean(safeTotal && clampedPage >= safeTotal);
    toast({
      title: done ? "Book finished!" : "Progress updated",
      description: `Page ${clampedPage}${safeTotal ? ` of ${safeTotal}` : ""} saved.`,
      status: "success",
      duration: 2200,
    });
    if (onClose) onClose();
  };

  const isOverlay = variant === "overlay";
  const btnBg = isOverlay ? EDITORIAL_TOKENS.colors.cardBtnBg : "transparent";
  const btnHoverBg = isOverlay
    ? EDITORIAL_TOKENS.colors.cardBtnHover
    : EDITORIAL_TOKENS.colors.surface;
  const hasState = Boolean(activeShelf || favourited || memberShelfIds.length > 0);

  return (
    <HStack
      spacing={1}
      onClick={stop}
      opacity={alwaysVisible || hasState || !isOverlay ? 1 : 0}
      _groupHover={{ opacity: 1 }}
      _groupFocusWithin={{ opacity: 1 }}
      sx={
        isOverlay
          ? {
              "@media (hover: none)": { opacity: 1 },
            }
          : undefined
      }
      transition="opacity 0.18s ease"
      flexShrink={0}
    >
      {/* 1. Favourite Toggle */}
      <Tooltip label={favourited ? "Remove Favourite" : "Favourite"} hasArrow>
        <IconButton
          aria-label={favourited ? "Remove from favourites" : "Add to favourites"}
          size="xs"
          isRound
          bg={btnBg}
          border={isOverlay ? "1px solid" : "none"}
          borderColor={EDITORIAL_TOKENS.colors.border}
          color={
            favourited
              ? EDITORIAL_TOKENS.colors.accent
              : EDITORIAL_TOKENS.colors.inkMuted
          }
          _hover={{ bg: btnHoverBg, color: EDITORIAL_TOKENS.colors.accent }}
          icon={
            <Icon
              as={FiHeart}
              boxSize={3.5}
              fill={favourited ? EDITORIAL_TOKENS.colors.accent : "none"}
            />
          }
          onClick={handleToggleFav}
        />
      </Tooltip>

      {/* 2. Quick Status + Custom Cloud Shelf Checklist Popover */}
      <Popover placement="bottom-end" isLazy>
        {() => (
          <>
            <Tooltip label="Shelves & Status" hasArrow>
              <Box>
                <PopoverTrigger>
                  <IconButton
                    aria-label="Manage shelves and reading status"
                    size="xs"
                    isRound
                    bg={btnBg}
                    border={isOverlay ? "1px solid" : "none"}
                    borderColor={EDITORIAL_TOKENS.colors.border}
                    color={
                      activeShelf || memberShelfIds.length > 0
                        ? EDITORIAL_TOKENS.colors.accent
                        : EDITORIAL_TOKENS.colors.inkMuted
                    }
                    _hover={{
                      bg: btnHoverBg,
                      color: EDITORIAL_TOKENS.colors.accent,
                    }}
                    icon={
                      <Icon
                        as={
                          memberShelfIds.length > 0 ? FiLayers : FiBookmark
                        }
                        boxSize={3.5}
                        fill={
                          activeShelf ? EDITORIAL_TOKENS.colors.accent : "none"
                        }
                      />
                    }
                  />
                </PopoverTrigger>
              </Box>
            </Tooltip>

            <Portal>
              <PopoverContent
                bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                borderColor={EDITORIAL_TOKENS.colors.border}
                boxShadow={EDITORIAL_TOKENS.shadows.card}
                w="250px"
                maxW="calc(100vw - 24px)"
                zIndex={1500}
                onClick={stop}
              >
                <PopoverArrow bg={EDITORIAL_TOKENS.colors.surfaceElevated} />
                <PopoverBody p={3}>
                <Text
                  fontSize="11px"
                  fontWeight={700}
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  color={EDITORIAL_TOKENS.colors.inkSubtle}
                  mb={1.5}
                >
                  Reading Status
                </Text>
                <Stack spacing={1} mb={2.5}>
                  {STATUS_OPTIONS.map((opt) => {
                    const selected = activeShelf === opt.key;
                    return (
                      <Button
                        key={opt.key}
                        size="xs"
                        justifyContent="space-between"
                        variant={selected ? "editorialSoft" : "ghost"}
                        onClick={() => handleStatusChange(opt.key)}
                        rightIcon={
                          selected ? <Icon as={FiCheck} boxSize={3} /> : undefined
                        }
                      >
                        {opt.label}
                      </Button>
                    );
                  })}
                </Stack>

                <Divider borderColor={EDITORIAL_TOKENS.colors.border} my={2} />

                <Text
                  fontSize="11px"
                  fontWeight={700}
                  textTransform="uppercase"
                  letterSpacing="0.06em"
                  color={EDITORIAL_TOKENS.colors.inkSubtle}
                  mb={1.5}
                >
                  Custom Shelves
                </Text>

                {!isAuthenticated ? (
                  <Button
                    size="xs"
                    w="100%"
                    variant="editorialOutline"
                    onClick={promptSignIn}
                  >
                    Sign in to use shelves
                  </Button>
                ) : (
                  <>
                    <VStack
                      align="stretch"
                      spacing={1.5}
                      maxH="136px"
                      overflowY="auto"
                      mb={2.5}
                    >
                      {customShelves.length === 0 ? (
                        <Text
                          fontSize="xs"
                          color={EDITORIAL_TOKENS.colors.inkMuted}
                        >
                          No custom shelves yet.
                        </Text>
                      ) : (
                        customShelves.map((shelf) => {
                          const checked = memberShelfIds.includes(shelf.id);
                          return (
                            <Checkbox
                              key={shelf.id}
                              size="sm"
                              colorScheme="fig"
                              isChecked={checked}
                              onChange={() =>
                                handleToggleCustomShelf(shelf.id, shelf.name)
                              }
                            >
                              <Text fontSize="xs" noOfLines={1}>
                                {shelf.name}{" "}
                                <Text
                                  as="span"
                                  color={EDITORIAL_TOKENS.colors.inkSubtle}
                                >
                                  ({shelf.bookCount})
                                </Text>
                              </Text>
                            </Checkbox>
                          );
                        })
                      )}
                    </VStack>

                    <Box as="form" onSubmit={handleCreateAndAdd}>
                      <HStack spacing={1.5}>
                        <Input
                          size="xs"
                          borderRadius="md"
                          placeholder="New shelf & add..."
                          value={newShelfName}
                          onChange={(e) => setNewShelfName(e.target.value)}
                          bg={EDITORIAL_TOKENS.colors.surface}
                        />
                        <IconButton
                          type="submit"
                          aria-label="Create shelf and add book"
                          size="xs"
                          variant="editorial"
                          isLoading={creatingShelf}
                          icon={<Icon as={FiFolderPlus} boxSize={3.5} />}
                        />
                      </HStack>
                    </Box>
                  </>
                )}
                </PopoverBody>
              </PopoverContent>
            </Portal>
          </>
        )}
      </Popover>

      {/* 3. Inline Log Pages Popover */}
      {showLogPages && (
        <Popover
          placement="bottom-end"
          isLazy
          onOpen={() => {
            setDraftPage(String(currentPage));
            setDraftTotal(totalPages ? String(totalPages) : "");
          }}
        >
          {({ onClose }) => (
            <>
              <Tooltip label="Log Pages" hasArrow>
                <Box>
                  <PopoverTrigger>
                    <IconButton
                      aria-label="Log reading progress"
                      size="xs"
                      isRound
                      bg={btnBg}
                      border={isOverlay ? "1px solid" : "none"}
                      borderColor={EDITORIAL_TOKENS.colors.border}
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      _hover={{
                        bg: btnHoverBg,
                        color: EDITORIAL_TOKENS.colors.accent,
                      }}
                      icon={<Icon as={FiBookOpen} boxSize={3.5} />}
                    />
                  </PopoverTrigger>
                </Box>
              </Tooltip>

              <Portal>
                <PopoverContent
                  bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                  borderColor={EDITORIAL_TOKENS.colors.border}
                  boxShadow={EDITORIAL_TOKENS.shadows.card}
                  w="236px"
                  maxW="calc(100vw - 24px)"
                  zIndex={1500}
                  onClick={stop}
                >
                  <PopoverArrow bg={EDITORIAL_TOKENS.colors.surfaceElevated} />
                  <PopoverBody
                    as="form"
                    p={3}
                    onSubmit={(e) => {
                    e.preventDefault();
                    const parsedPage = Number.parseInt(draftPage, 10);
                    const parsedTotal = draftTotal.trim()
                      ? Number.parseInt(draftTotal, 10)
                      : null;
                    if (!Number.isFinite(parsedPage) || parsedPage < 0) return;
                    commitProgress(parsedPage, parsedTotal, onClose);
                  }}
                >
                  <Text fontSize="xs" fontWeight={600} mb={1.5}>
                    Log Pages
                  </Text>
                  <HStack spacing={2} mb={2}>
                    <NumberInput
                      size="xs"
                      min={0}
                      max={99999}
                      value={draftPage}
                      onChange={(v) => setDraftPage(v)}
                      flex={1}
                    >
                      <NumberInputField borderRadius="md" placeholder="Read" />
                    </NumberInput>
                    <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
                      /
                    </Text>
                    <NumberInput
                      size="xs"
                      min={1}
                      max={99999}
                      value={draftTotal}
                      onChange={(v) => setDraftTotal(v)}
                      flex={1}
                    >
                      <NumberInputField borderRadius="md" placeholder="Total" />
                    </NumberInput>
                  </HStack>

                  <HStack spacing={1.5} mb={2.5}>
                    <Button
                      size="xs"
                      variant="editorialOutline"
                      flex={1}
                      onClick={() => {
                        const base = Number.parseInt(draftPage, 10) || 0;
                        const tot = Number.parseInt(draftTotal, 10) || totalPages;
                        commitProgress(base + 10, tot, onClose);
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
                        const tot = Number.parseInt(draftTotal, 10) || totalPages;
                        commitProgress(base + 25, tot, onClose);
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
                        commitProgress(tot, tot, onClose);
                      }}
                    >
                      Done
                    </Button>
                  </HStack>

                    <Button type="submit" size="xs" w="100%" variant="editorial">
                      Save Progress
                    </Button>
                  </PopoverBody>
                </PopoverContent>
              </Portal>
            </>
          )}
        </Popover>
      )}

      {/* 4. Optional Context-Aware Remove */}
      {onRemove && (
        <Tooltip label={removeLabel || "Remove"} hasArrow>
          <IconButton
            aria-label={removeLabel || "Remove"}
            size="xs"
            isRound
            bg={btnBg}
            border={isOverlay ? "1px solid" : "none"}
            borderColor={EDITORIAL_TOKENS.colors.border}
            color={EDITORIAL_TOKENS.colors.danger}
            _hover={{ bg: btnHoverBg }}
            icon={<Icon as={FiTrash2} boxSize={3.5} />}
            onClick={(e) => {
              stop(e);
              onRemove();
            }}
          />
        </Tooltip>
      )}
    </HStack>
  );
}

export default BookQuickActions;
