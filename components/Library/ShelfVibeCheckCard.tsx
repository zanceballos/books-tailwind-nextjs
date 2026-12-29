import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  SimpleGrid,
  Stack,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { AnimatePresence, motion } from "framer-motion";
import { FiCheck, FiPlus, FiRefreshCw, FiZap } from "react-icons/fi";
import { auth } from "../../config/firebase";
import { JAWA_RATE_LIMIT_MESSAGE } from "../../lib/aiClient";
import type { SuggestedShelf } from "../../lib/aiCache";
import { useReaderStore } from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { JawaMascot, type JawaMood } from "../mascots/JawaMascot";
import { SourceTransparencyPill } from "../ui/SourceTransparencyPill";
import { useEditorialToast } from "../ui/ToastProvider";
import { useHydratedReducedMotion } from "../motion/MotionPrimitives";

const MotionBox = motion(Box);

type VibeStatus = "idle" | "searching" | "success" | "rate_limited";

interface VibeState {
  status: VibeStatus;
  text: string;
  tags: string[];
  suggestedShelves: SuggestedShelf[];
  cached?: boolean;
  fallback?: boolean;
  message?: string;
}

const INITIAL_VIBE: VibeState = {
  status: "idle",
  text: "",
  tags: [],
  suggestedShelves: [],
};

function computeShelfHash(ids: string[]): string {
  const sorted = Array.from(new Set(ids)).sort().join("|");
  if (!sorted) return "empty";
  // Lightweight deterministic FNV-1a 32-bit hash (client-safe, zero crypto import)
  let h = 2166136261;
  for (let i = 0; i < sorted.length; i += 1) {
    h ^= sorted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `s_${(h >>> 0).toString(16)}`;
}

function capClientWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  return `${words.slice(0, maxWords).join(" ").replace(/[,;:\s]+$/, "")}\u2026`;
}

/**
 * Shelf "Vibe Check" & Gap Analysis powered exclusively by existing metadata
 * in `useReaderStore` (zero Google Books API quota).
 */
export function ShelfVibeCheckCard() {
  const {
    getBooksByShelf,
    getFavourites,
    customShelves,
    createCustomShelf,
  } = useReaderStore();
  const toast = useEditorialToast();
  const reducedMotion = useHydratedReducedMotion();

  const [state, setState] = useState<VibeState>(INITIAL_VIBE);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [creatingName, setCreatingName] = useState<string | null>(null);
  const [createdNames, setCreatedNames] = useState<Set<string>>(new Set());
  const controllerRef = useRef<AbortController | null>(null);

  const shelfBooks = useMemo(() => {
    const reading = getBooksByShelf("reading").map((e) => e.book);
    const want = getBooksByShelf("want-to-read").map((e) => e.book);
    const finished = getBooksByShelf("finished").map((e) => e.book);
    const favs = getFavourites();
    const seen = new Set<string>();
    const list: Array<{
      id: string;
      title: string;
      authors: string[];
      categories: string[];
    }> = [];

    for (const b of [...favs, ...reading, ...finished, ...want]) {
      if (!b?.id || seen.has(b.id)) continue;
      seen.add(b.id);
      list.push({
        id: b.id,
        title: b.title,
        authors: b.authors.slice(0, 2),
        categories: b.categories.slice(0, 2),
      });
      if (list.length >= 30) break;
    }
    return list;
  }, [getBooksByShelf, getFavourites]);

  const shelfHash = useMemo(
    () => computeShelfHash(shelfBooks.map((b) => b.id)),
    [shelfBooks]
  );

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  // Zero-token cached read on mount or whenever shelf contents change (add/remove invalidates)
  useEffect(() => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState(INITIAL_VIBE);
    if (shelfHash === "empty") {
      setCreatedNames(new Set());
    }

    const checkCache = async () => {
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        try {
          const user = auth?.currentUser;
          if (user && typeof user.getIdToken === "function") {
            const token = await user.getIdToken();
            if (token) headers.Authorization = `Bearer ${token}`;
          }
        } catch {
          // Proceed as guest
        }

        const res = await fetch("/api/ai/companion", {
          method: "POST",
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            mode: "vibe",
            cacheOnly: true,
            title: "My Shelf",
            shelfHash,
            shelfBooks,
          }),
        });
        if (!res.ok || controller.signal.aborted) return;
        const data = (await res.json()) as {
          cached?: boolean;
          text?: string;
          tags?: string[];
          suggestedShelves?: SuggestedShelf[];
        };
        if (data.cached && data.text?.trim() && !controller.signal.aborted) {
          setState({
            status: "success",
            text: data.text.trim(),
            tags: Array.isArray(data.tags) ? data.tags : [],
            suggestedShelves: Array.isArray(data.suggestedShelves)
              ? data.suggestedShelves
              : [],
            cached: true,
            fallback: false,
          });
        }
      } catch {
        // Silent cache miss
      }
    };

    if (shelfBooks.length > 0) {
      void checkCache();
    }
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shelfHash]);

  const runVibeCheck = async (forceRefresh = false) => {
    if (state.status === "searching" || cooldownSeconds > 0) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setState((prev) => ({
      ...prev,
      status: "searching",
      message: undefined,
    }));

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      try {
        const user = auth?.currentUser;
        if (user && typeof user.getIdToken === "function") {
          const token = await user.getIdToken();
          if (token) headers.Authorization = `Bearer ${token}`;
        }
      } catch {
        // Proceed as guest
      }

      const res = await fetch("/api/ai/companion", {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          mode: "vibe",
          forceRefresh,
          title: "My Shelf",
          shelfHash,
          shelfBooks,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        text?: string;
        tags?: string[];
        suggestedShelves?: SuggestedShelf[];
        cached?: boolean;
        fallback?: boolean;
        message?: string;
        retryAfter?: number;
      };

      if (controller.signal.aborted) return;

      if (res.status === 429) {
        const retryAfter =
          typeof data.retryAfter === "number" && Number.isFinite(data.retryAfter)
            ? Math.min(120, Math.max(5, Math.round(data.retryAfter)))
            : 60;
        setCooldownSeconds(retryAfter);
        setState({
          status: "rate_limited",
          text: data.text?.trim() || "",
          tags: Array.isArray(data.tags) ? data.tags : [],
          suggestedShelves: Array.isArray(data.suggestedShelves)
            ? data.suggestedShelves
            : [],
          cached: false,
          fallback: true,
          message: data.message || JAWA_RATE_LIMIT_MESSAGE,
        });
        return;
      }

      if (data.text?.trim()) {
        setState({
          status: "success",
          text: data.text.trim(),
          tags: Array.isArray(data.tags) ? data.tags : [],
          suggestedShelves: Array.isArray(data.suggestedShelves)
            ? data.suggestedShelves
            : [],
          cached: Boolean(data.cached),
          fallback: Boolean(data.fallback),
          message: data.fallback ? data.message : undefined,
        });
        return;
      }

      setState(INITIAL_VIBE);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      if (!controller.signal.aborted) setState(INITIAL_VIBE);
    }
  };

  const handleCreateSuggestedShelf = async (shelf: SuggestedShelf) => {
    if (creatingName) return;
    setCreatingName(shelf.name);
    try {
      const id = await createCustomShelf(shelf.name, shelf.description);
      if (id) {
        setCreatedNames((prev) => new Set(prev).add(shelf.name.toLowerCase()));
        toast({
          title: "Custom shelf created",
          description: `"${shelf.name}" is ready in your library.`,
          status: "success",
          duration: 2400,
        });
      }
    } finally {
      setCreatingName(null);
    }
  };

  const existingNames = useMemo(() => {
    const names = new Set<string>(createdNames);
    for (const s of customShelves) {
      if (s?.name) names.add(s.name.toLowerCase());
    }
    return names;
  }, [customShelves, createdNames]);

  const isRateLimited = state.status === "rate_limited";
  const mascotMood: JawaMood =
    state.status === "searching"
      ? "searching"
      : isRateLimited
      ? "rate_limited"
      : "success";

  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={
        isRateLimited
          ? EDITORIAL_TOKENS.colors.apricotBorder
          : EDITORIAL_TOKENS.colors.border
      }
      borderRadius="16px"
      p={{ base: 4, md: 5 }}
      boxShadow={EDITORIAL_TOKENS.shadows.card}
    >
      <Flex
        align={{ base: "flex-start", sm: "center" }}
        justify="space-between"
        direction={{ base: "column", sm: "row" }}
        gap={3}
      >
        <HStack spacing={3} align="center">
          <Flex
            w="42px"
            h="42px"
            borderRadius="12px"
            bg={EDITORIAL_TOKENS.colors.aubergine}
            border="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.aubergineBorder}
            align="center"
            justify="center"
            overflow="hidden"
            flexShrink={0}
          >
            <JawaMascot
              mood={state.status === "idle" ? "idle" : mascotMood}
              size={38}
              showBadge={false}
              ariaLabel={`Jawa shelf vibe check (${mascotMood})`}
            />
          </Flex>
          <Box>
            <HStack spacing={2} flexWrap="wrap">
              <Heading
                as="h2"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize="lg"
                color={EDITORIAL_TOKENS.colors.ink}
              >
                {isRateLimited ? "Uttini!" : "Shelf Vibe Check"}
              </Heading>
              <SourceTransparencyPill
                source={
                  state.status === "idle" || state.fallback
                    ? "Your Firestore shelf"
                    : state.cached
                    ? "AI summary / cached"
                    : "AI summary"
                }
              />
            </HStack>
            <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
              {shelfBooks.length > 0
                ? `Analyzes ${shelfBooks.length} shelved ${
                    shelfBooks.length === 1 ? "book" : "books"
                  } locally — zero catalog quota.`
                : "Shelve a book or two to unlock your reading vibe check."}
            </Text>
          </Box>
        </HStack>

        <Button
          type="button"
          size="xs"
          variant={state.status === "idle" ? "editorial" : "editorialOutline"}
          flexShrink={0}
          leftIcon={
            <Icon
              as={state.status === "idle" ? FiZap : FiRefreshCw}
              boxSize={3}
            />
          }
          isLoading={state.status === "searching"}
          loadingText="Checking"
          isDisabled={shelfBooks.length === 0 || cooldownSeconds > 0}
          onClick={() => runVibeCheck(state.status !== "idle")}
        >
          {cooldownSeconds > 0
            ? `Wait ${cooldownSeconds}s`
            : state.status === "idle"
            ? "Run Vibe Check"
            : "Refresh"}
        </Button>
      </Flex>

      <AnimatePresence initial={false}>
        {state.status !== "idle" && (
          <MotionBox
            key={`vibe-body-${state.status}`}
            mt={4}
            pt={3.5}
            borderTop="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: reducedMotion ? 0 : 0.2, ease: "easeOut" }}
          >
            {state.status === "searching" ? (
              <Text
                fontSize="xs"
                color={EDITORIAL_TOKENS.colors.inkMuted}
                fontStyle="italic"
              >
                Reading your shelf patterns&hellip;
              </Text>
            ) : (
              <Stack spacing={3.5}>
                {isRateLimited && state.message && (
                  <Text
                    fontSize="11px"
                    fontWeight={600}
                    color={EDITORIAL_TOKENS.colors.apricotInk}
                  >
                    {capClientWords(state.message, 24)}
                  </Text>
                )}

                {state.text && (
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.serif}
                    fontSize="sm"
                    lineHeight="1.65"
                    color={EDITORIAL_TOKENS.colors.ink}
                  >
                    {capClientWords(state.text, 58)}
                  </Text>
                )}

                {state.tags.length > 0 && (
                  <Wrap spacing={1.5}>
                    {state.tags.slice(0, 5).map((tag) => (
                      <WrapItem key={tag}>
                        <Badge
                          fontSize="10px"
                          px={2}
                          py={0.5}
                          borderRadius="full"
                          bg={EDITORIAL_TOKENS.colors.accentSoft}
                          color={EDITORIAL_TOKENS.colors.accent}
                          textTransform="none"
                          fontWeight={600}
                        >
                          {tag}
                        </Badge>
                      </WrapItem>
                    ))}
                  </Wrap>
                )}

                {state.suggestedShelves.length > 0 && (
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                    {state.suggestedShelves.slice(0, 2).map((shelf) => {
                      const alreadyExists = existingNames.has(
                        shelf.name.toLowerCase()
                      );
                      return (
                        <Flex
                          key={shelf.name}
                          align="center"
                          justify="space-between"
                          gap={3}
                          p={3}
                          borderRadius="12px"
                          bg={EDITORIAL_TOKENS.colors.surface}
                          border="1px solid"
                          borderColor={EDITORIAL_TOKENS.colors.border}
                        >
                          <Box minW={0}>
                            <Text
                              fontSize="xs"
                              fontWeight={600}
                              color={EDITORIAL_TOKENS.colors.ink}
                              noOfLines={1}
                            >
                              {shelf.name}
                            </Text>
                            <Text
                              fontSize="11px"
                              color={EDITORIAL_TOKENS.colors.inkMuted}
                              noOfLines={2}
                            >
                              {shelf.description}
                            </Text>
                          </Box>
                          <Button
                            type="button"
                            size="xs"
                            variant={
                              alreadyExists ? "editorialSoft" : "editorial"
                            }
                            flexShrink={0}
                            isDisabled={
                              alreadyExists || creatingName === shelf.name
                            }
                            isLoading={creatingName === shelf.name}
                            leftIcon={
                              <Icon
                                as={alreadyExists ? FiCheck : FiPlus}
                                boxSize={3}
                              />
                            }
                            onClick={() => handleCreateSuggestedShelf(shelf)}
                          >
                            {alreadyExists ? "Created" : "Create Shelf"}
                          </Button>
                        </Flex>
                      );
                    })}
                  </SimpleGrid>
                )}
              </Stack>
            )}
          </MotionBox>
        )}
      </AnimatePresence>
    </Box>
  );
}

export default ShelfVibeCheckCard;
