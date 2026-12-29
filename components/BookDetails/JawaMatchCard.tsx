import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  Text,
} from "@chakra-ui/react";
import { FiZap } from "react-icons/fi";
import { auth } from "../../config/firebase";
import type { Book } from "../../lib/googleBooks";
import { JAWA_RATE_LIMIT_MESSAGE } from "../../lib/aiClient";
import { useReaderStore } from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { JawaMascot, type JawaMood } from "../mascots/JawaMascot";
import { SourceTransparencyPill } from "../ui/SourceTransparencyPill";
import { useHydratedReducedMotion } from "../motion/MotionPrimitives";
import { AnimatePresence, motion } from "framer-motion";

const MotionBox = motion(Box);

export interface JawaMatchCardProps {
  book: Book;
  compact?: boolean;
}

type MatchStatus = "idle" | "searching" | "success" | "rate_limited";

interface MatchState {
  status: MatchStatus;
  text: string;
  badge?: string;
  cached?: boolean;
  fallback?: boolean;
  message?: string;
}

const INITIAL_MATCH: MatchState = { status: "idle", text: "" };

function capClientWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  return `${words.slice(0, maxWords).join(" ").replace(/[,;:\s]+$/, "")}\u2026`;
}

/**
 * On-demand (with zero-token cache read) "Why You'll Like This" match note
 * comparing the target book against the user's top 3 favourites/finished books.
 */
export function JawaMatchCard({ book, compact = false }: JawaMatchCardProps) {
  const { getFavourites, getBooksByShelf } = useReaderStore();
  const reducedMotion = useHydratedReducedMotion();
  const [state, setState] = useState<MatchState>(INITIAL_MATCH);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  const tasteBooks = useMemo(() => {
    const favs = getFavourites();
    const finished = getBooksByShelf("finished").map((e) => e.book);
    const seen = new Set<string>();
    const picked: Array<{
      id: string;
      title: string;
      authors: string[];
      categories: string[];
    }> = [];

    for (const snap of [...favs, ...finished]) {
      if (!snap?.id || snap.id === book.id || seen.has(snap.id)) continue;
      seen.add(snap.id);
      picked.push({
        id: snap.id,
        title: snap.title,
        authors: snap.authors.slice(0, 2),
        categories: snap.categories.slice(0, 2),
      });
      if (picked.length >= 3) break;
    }
    return picked;
  }, [book.id, getFavourites, getBooksByShelf]);

  const tasteKey = tasteBooks.map((b) => b.id).join("|");

  // Cooldown countdown after 429
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  // Zero-token cache lookup only on mount / book change (never invokes LLM)
  useEffect(() => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState(INITIAL_MATCH);

    const checkCache = async () => {
      try {
        const res = await fetch("/api/ai/companion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            mode: "match",
            cacheOnly: true,
            volumeId: book.id,
            title: book.title,
            authors: book.authors.slice(0, 2),
            categories: book.categories.slice(0, 3),
            tasteBooks,
          }),
        });
        if (!res.ok || controller.signal.aborted) return;
        const data = (await res.json()) as {
          cached?: boolean;
          text?: string;
          badge?: string;
        };
        if (data.cached && data.text?.trim() && !controller.signal.aborted) {
          setState({
            status: "success",
            text: data.text.trim(),
            badge: data.badge,
            cached: true,
            fallback: false,
          });
        }
      } catch {
        // Silent cache miss
      }
    };

    void checkCache();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id, tasteKey]);

  const handleAskMatch = async () => {
    if (state.status === "searching" || cooldownSeconds > 0) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setState({ status: "searching", text: "" });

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
          mode: "match",
          volumeId: book.id,
          title: book.title,
          authors: book.authors.slice(0, 2),
          categories: book.categories.slice(0, 3),
          description: (book.description || book.subtitle || "").slice(0, 360),
          tasteBooks,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        text?: string;
        badge?: string;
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
          badge: data.badge,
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
          badge: data.badge,
          cached: Boolean(data.cached),
          fallback: Boolean(data.fallback),
          message: data.fallback ? data.message : undefined,
        });
        return;
      }

      setState(INITIAL_MATCH);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      if (!controller.signal.aborted) setState(INITIAL_MATCH);
    }
  };

  const isRateLimited = state.status === "rate_limited";
  const mascotMood: JawaMood =
    state.status === "searching"
      ? "searching"
      : isRateLimited
      ? "rate_limited"
      : "success";

  if (state.status === "idle") {
    return (
      <Flex
        align={{ base: "flex-start", sm: "center" }}
        justify="space-between"
        direction={{ base: "column", sm: compact ? "column" : "row" }}
        gap={2.5}
        p={compact ? 3 : 3.5}
        mt={compact ? 4 : 0}
        borderRadius="12px"
        bg={EDITORIAL_TOKENS.colors.surface}
        border="1px solid"
        borderColor={EDITORIAL_TOKENS.colors.border}
      >
        <Box minW={0}>
          <HStack spacing={2} flexWrap="wrap">
            <Text
              fontSize="xs"
              fontWeight={600}
              color={EDITORIAL_TOKENS.colors.ink}
            >
              Why You&apos;ll Like This
            </Text>
            <SourceTransparencyPill source="Your Firestore shelf" />
          </HStack>
          <Text
            fontSize="11px"
            color={EDITORIAL_TOKENS.colors.inkMuted}
            mt={0.5}
          >
            {tasteBooks.length > 0
              ? `Compare against ${tasteBooks.length} favourite/finished ${
                  tasteBooks.length === 1 ? "book" : "books"
                }.`
              : "Check how this edition fits your reading taste."}
          </Text>
        </Box>
        <Button
          type="button"
          size="xs"
          variant="editorialOutline"
          flexShrink={0}
          leftIcon={<Icon as={FiZap} boxSize={3} />}
          isDisabled={cooldownSeconds > 0}
          onClick={handleAskMatch}
        >
          {cooldownSeconds > 0 ? `Wait ${cooldownSeconds}s` : "Check Match"}
        </Button>
      </Flex>
    );
  }

  return (
    <AnimatePresence initial={false}>
      <MotionBox
        key={`match-${state.status}`}
        p={compact ? 3 : 3.5}
        mt={compact ? 4 : 0}
        borderRadius="12px"
        bg={EDITORIAL_TOKENS.colors.surface}
        border="1px solid"
        borderColor={
          isRateLimited
            ? EDITORIAL_TOKENS.colors.apricotBorder
            : EDITORIAL_TOKENS.colors.border
        }
        initial={reducedMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
        transition={{ duration: reducedMotion ? 0 : 0.2, ease: "easeOut" }}
      >
        <Flex align="flex-start" gap={2.5}>
          <Flex
            w={compact ? "36px" : "42px"}
            h={compact ? "36px" : "42px"}
            borderRadius="10px"
            bg={EDITORIAL_TOKENS.colors.aubergine}
            border="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.aubergineBorder}
            align="center"
            justify="center"
            overflow="hidden"
            flexShrink={0}
          >
            <JawaMascot
              mood={mascotMood}
              size={compact ? 32 : 38}
              showBadge={false}
              ariaLabel={`Jawa match companion (${mascotMood})`}
            />
          </Flex>

          <Box flex={1} minW={0}>
            <HStack spacing={1.5} mb={1} flexWrap="wrap">
              <Text
                fontSize="11px"
                fontWeight={700}
                color={
                  isRateLimited
                    ? EDITORIAL_TOKENS.colors.apricotInk
                    : EDITORIAL_TOKENS.colors.accent
                }
              >
                {isRateLimited ? "Uttini!" : "Why You\u2019ll Like This"}
              </Text>
              {state.badge && (
                <Badge
                  fontSize="9px"
                  px={1.5}
                  py={0}
                  borderRadius="full"
                  bg={EDITORIAL_TOKENS.colors.accentSoft}
                  color={EDITORIAL_TOKENS.colors.accent}
                  textTransform="none"
                  fontWeight={600}
                >
                  {state.badge}
                </Badge>
              )}
              <SourceTransparencyPill
                source={
                  state.fallback
                    ? "Your Firestore shelf"
                    : state.cached
                    ? "AI summary / cached"
                    : "AI summary"
                }
              />
            </HStack>

            {state.status === "searching" ? (
              <Text
                fontSize="xs"
                color={EDITORIAL_TOKENS.colors.inkMuted}
                fontStyle="italic"
              >
                Comparing against your shelf&hellip;
              </Text>
            ) : (
              <>
                {isRateLimited && state.message && (
                  <Text
                    fontSize="11px"
                    fontWeight={600}
                    color={EDITORIAL_TOKENS.colors.apricotInk}
                    mb={0.5}
                  >
                    {capClientWords(state.message, 24)}
                  </Text>
                )}
                {state.text && (
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.serif}
                    fontSize="xs"
                    lineHeight="1.55"
                    color={EDITORIAL_TOKENS.colors.ink}
                  >
                    {capClientWords(state.text, 28)}
                  </Text>
                )}
              </>
            )}
          </Box>
        </Flex>
      </MotionBox>
    </AnimatePresence>
  );
}

export default JawaMatchCard;
