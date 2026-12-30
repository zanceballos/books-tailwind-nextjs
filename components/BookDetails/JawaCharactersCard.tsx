import React, { useEffect, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  NumberInput,
  NumberInputField,
  SimpleGrid,
  Slider,
  SliderFilledTrack,
  SliderThumb,
  SliderTrack,
  Stack,
  Text,
} from "@chakra-ui/react";
import { FiUsers, FiZap } from "react-icons/fi";
import { auth } from "../../config/firebase";
import { useAuth } from "../../service/AuthService";
import type { Book } from "../../lib/googleBooks";
import type { CharacterCardItem } from "../../lib/aiCache";
import { useReaderStore } from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { floorProgressBucket } from "../JawaRecapControl";
import { JawaMascot, type JawaMood } from "../mascots/JawaMascot";
import { SourceTransparencyPill } from "../ui/SourceTransparencyPill";
import { useEditorialToast } from "../ui/ToastProvider";

export interface JawaCharactersCardProps {
  book: Book;
}

/**
 * Bookmark-gated "Who is this again?" character & relationship panel.
 * Requires the reader to confirm their current page/percent before generating,
 * never auto-fires on mount, caches by `{bookId}_{progressBucket}`, and renders
 * all AI text strictly as plain React text nodes.
 */
export function JawaCharactersCard({ book }: JawaCharactersCardProps) {
  const { currentUser } = useAuth();
  const { getShelfEntry } = useReaderStore();
  const toast = useEditorialToast();
  const entry = getShelfEntry(book.id);

  const initialTotal = entry?.progress.totalPages ?? book.pageCount ?? 300;
  const initialPage = entry?.progress.currentPage ?? 0;

  const [confirmedPage, setConfirmedPage] = useState<number>(initialPage);
  const [status, setStatus] = useState<"idle" | "searching" | "success" | "rate_limited">("idle");
  const [summary, setSummary] = useState<string>("");
  const [characters, setCharacters] = useState<CharacterCardItem[]>([]);
  const [cached, setCached] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setConfirmedPage(initialPage);
    setStatus("idle");
    setCharacters([]);
    setSummary("");
    setMessage(null);
  }, [book.id, initialPage]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const totalPages = Math.max(1, initialTotal);
  const pct = Math.min(100, Math.round((confirmedPage / totalPages) * 100));
  const bucket = floorProgressBucket(pct);

  const handleReveal = async () => {
    if (status === "searching") return;
    if (!currentUser || !auth?.currentUser) {
      toast({
        title: "Sign in to unlock Jawa AI",
        description: "Sign in to view bookmark-gated character guides.",
        status: "info",
        icon: "jawa",
        duration: 4200,
        action: { label: "Sign in", href: "/account/login" },
      });
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("searching");
    setMessage(null);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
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
          mode: "characters",
          volumeId: book.id,
          title: book.title,
          authors: book.authors.slice(0, 3),
          categories: book.categories.slice(0, 3),
          description: book.description || book.textSnippet || "",
          pagesRead: confirmedPage,
          totalPages,
          progressPercent: pct,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        text?: string;
        characters?: CharacterCardItem[];
        cached?: boolean;
        fallback?: boolean;
        message?: string;
      };

      if (controller.signal.aborted) return;

      const list = Array.isArray(data.characters) ? data.characters.slice(0, 4) : [];
      setSummary(data.text || "");
      setCharacters(list);
      setCached(Boolean(data.cached));
      setFallback(Boolean(data.fallback));
      setMessage(data.message || null);
      setStatus(res.status === 429 || data.fallback ? "rate_limited" : "success");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      if (!controller.signal.aborted) {
        setStatus("rate_limited");
        setFallback(true);
        setMessage("Couldn't reach Jawa right now — try again in a moment.");
      }
    }
  };

  const mascotMood: JawaMood =
    status === "searching" ? "searching" : status === "rate_limited" ? "rate_limited" : status === "success" ? "success" : "idle";

  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="16px"
      p={{ base: 4, md: 5 }}
      boxShadow={EDITORIAL_TOKENS.shadows.card}
    >
      <Flex
        direction={{ base: "column", sm: "row" }}
        align={{ base: "flex-start", sm: "center" }}
        justify="space-between"
        gap={3}
        mb={4}
      >
        <HStack spacing={2.5}>
          <Flex
            w="38px"
            h="38px"
            borderRadius="11px"
            bg={EDITORIAL_TOKENS.colors.aubergine}
            border="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.aubergineBorder}
            align="center"
            justify="center"
            flexShrink={0}
          >
            <JawaMascot mood={mascotMood} size={32} showBadge={false} />
          </Flex>
          <Box>
            <HStack spacing={2} flexWrap="wrap">
              <Heading as="h3" fontFamily={EDITORIAL_TOKENS.fonts.display} fontSize="md">
                Who is this again?
              </Heading>
              <Badge variant="editorialAccent" fontSize="10px">
                {bucket}% boundary
              </Badge>
              {status !== "idle" && status !== "searching" && (
                <SourceTransparencyPill
                  source={fallback ? "Your shelf" : cached ? "AI summary / cached" : "AI summary"}
                />
              )}
            </HStack>
            <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
              Confirm your bookmark first — zero spoilers past this point.
            </Text>
          </Box>
        </HStack>

        <Button
          size="xs"
          minH={{ base: "40px", sm: "28px" }}
          px={{ base: 4, sm: 3 }}
          variant="editorial"
          leftIcon={<Icon as={status === "idle" ? FiUsers : FiZap} boxSize={3} />}
          isLoading={status === "searching"}
          loadingText="Checking"
          onClick={handleReveal}
          flexShrink={0}
        >
          {status === "idle" ? "Reveal Cast" : "Refresh"}
        </Button>
      </Flex>

      {/* Progress confirmation slider + input (stacks cleanly on mobile) */}
      <Flex
        direction={{ base: "column", sm: "row" }}
        align={{ base: "stretch", sm: "center" }}
        gap={{ base: 3, sm: 4 }}
        mb={status !== "idle" ? 4 : 0}
      >
        <Slider
          aria-label="Confirm current page"
          min={0}
          max={totalPages}
          value={confirmedPage}
          onChange={(val) => setConfirmedPage(val)}
          flex={1}
          py={{ base: 2, sm: 0 }}
          focusThumbOnChange={false}
        >
          <SliderTrack bg={EDITORIAL_TOKENS.colors.surface}>
            <SliderFilledTrack bg={EDITORIAL_TOKENS.colors.accent} />
          </SliderTrack>
          <SliderThumb boxSize={{ base: 6, sm: 4 }} bg={EDITORIAL_TOKENS.colors.accent} />
        </Slider>

        <HStack spacing={1.5} flexShrink={0} justify={{ base: "flex-end", sm: "flex-start" }}>
          <NumberInput
            size={{ base: "sm", sm: "xs" }}
            w={{ base: "80px", sm: "68px" }}
            min={0}
            max={totalPages}
            value={confirmedPage}
            onChange={(_, n) => setConfirmedPage(Number.isFinite(n) ? Math.max(0, Math.min(totalPages, n)) : 0)}
          >
            <NumberInputField borderRadius="md" textAlign="center" />
          </NumberInput>
          <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted} whiteSpace="nowrap">
            / {totalPages} ({pct}%)
          </Text>
        </HStack>
      </Flex>

      {status === "searching" && (
        <Text fontSize="xs" fontStyle="italic" color={EDITORIAL_TOKENS.colors.inkMuted}>
          Gathering spoiler-safe character notes up to {bucket}%&hellip;
        </Text>
      )}

      {message && status !== "searching" && (
        <Text fontSize="11px" color={EDITORIAL_TOKENS.colors.apricotInk} fontWeight={600} mb={2}>
          {message}
        </Text>
      )}

      {status !== "idle" && status !== "searching" && (
        <Stack spacing={3}>
          {summary && (
            <Text fontFamily={EDITORIAL_TOKENS.fonts.serif} fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
              {summary}
            </Text>
          )}
          {characters.length > 0 && (
            <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={2.5}>
              {characters.map((c, idx) => (
                <Box
                  key={`${c.name}-${idx}`}
                  p={3}
                  borderRadius="12px"
                  bg={EDITORIAL_TOKENS.colors.surface}
                  border="1px solid"
                  borderColor={EDITORIAL_TOKENS.colors.border}
                >
                  <Flex justify="space-between" align="baseline" gap={2} mb={0.5}>
                    <Text fontSize="xs" fontWeight={700} color={EDITORIAL_TOKENS.colors.ink}>
                      {c.name}
                    </Text>
                    <Badge fontSize="9px" variant="editorial" flexShrink={0}>
                      {c.role}
                    </Badge>
                  </Flex>
                  <Text fontSize="11px" color={EDITORIAL_TOKENS.colors.inkMuted} lineHeight="1.45">
                    {c.relation}
                  </Text>
                </Box>
              ))}
            </SimpleGrid>
          )}
        </Stack>
      )}
    </Box>
  );
}

export default JawaCharactersCard;
