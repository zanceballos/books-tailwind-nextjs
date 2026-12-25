import React, { useEffect, useRef, useState } from "react";
import NextLink from "next/link";
import {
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
import { FiRefreshCw, FiZap } from "react-icons/fi";
import type { Book } from "../../lib/googleBooks";
import type { BookInsights } from "../../lib/ai";
import {
  bookToInsightInput,
  fetchBookInsights,
  getCachedBookInsightsClient,
  isRateLimitError,
  JAWA_RATE_LIMIT_MESSAGE,
} from "../../lib/aiClient";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { JawaLoader } from "../JawaLoader";
import { JawaMascot } from "../mascots/JawaMascot";
import { useEditorialToast } from "../ui/ToastProvider";

export interface JawaInsightsCardProps {
  book: Book;
}

/**
 * Flat, breathable editorial book insights powered by Jawa AI.
 * Checks zero-token global cache on mount; requires explicit user click to generate
 * fresh AI insights so opening book pages never triggers unintended AI spend.
 */
export function JawaInsightsCard({ book }: JawaInsightsCardProps) {
  const toast = useEditorialToast();
  const [insights, setInsights] = useState<BookInsights | null>(null);
  const [checkingCache, setCheckingCache] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const activeControllerRef = useRef<AbortController | null>(null);

  // Cooldown countdown after 429 rate limit
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  // Zero-token cache lookup on book change (never invokes LLM automatically)
  useEffect(() => {
    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    setInsights(null);
    setError(null);
    setGenerating(false);
    setCheckingCache(true);

    getCachedBookInsightsClient(bookToInsightInput(book), {
      signal: controller.signal,
    })
      .then((cached) => {
        if (!controller.signal.aborted && cached) {
          setInsights(cached);
        }
      })
      .catch((err) => {
        if (err instanceof Error && err.name === "AbortError") return;
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCheckingCache(false);
        }
      });

    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  const handleGenerateInsights = async (forceRefresh = false) => {
    if (generating || cooldownSeconds > 0) return;

    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    setGenerating(true);
    setError(null);

    try {
      const data = await fetchBookInsights(bookToInsightInput(book), {
        signal: controller.signal,
        forceRefresh,
      });
      if (!controller.signal.aborted) {
        setInsights(data);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      if (isRateLimitError(err)) {
        const waitSec = Math.min(err.retryAfter || 60, 120);
        setCooldownSeconds(waitSec);
        const msg = err.message || JAWA_RATE_LIMIT_MESSAGE;
        setError(msg);
        toast({
          title: "Uttini! Sandcrawler cooling down",
          description: msg,
          status: "warning",
          icon: "jawa",
          duration: 5000,
        });
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Jawa Insights are temporarily unavailable."
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setGenerating(false);
      }
    }
  };

  const isBusy = checkingCache || generating;

  return (
    <Box
      pt={6}
      borderTop="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
    >
      <Flex
        align={{ base: "flex-start", sm: "center" }}
        justify="space-between"
        direction={{ base: "column", sm: "row" }}
        gap={3}
        mb={5}
      >
        <HStack spacing={3}>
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
              mood={generating ? "searching" : error ? "confused" : "idle"}
              size={38}
              showBadge={false}
            />
          </Flex>
          <Box>
            <Heading
              as="h2"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize="xl"
              color={EDITORIAL_TOKENS.colors.ink}
            >
              Jawa Literary Notes
            </Heading>
            <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
              {insights?.pacing && !isBusy
                ? `Spoiler-free notes · Pacing: ${insights.pacing}`
                : "Spoiler-free notes curated from live catalog metadata"}
            </Text>
          </Box>
        </HStack>
      </Flex>

      {isBusy ? (
        <JawaLoader compact />
      ) : error ? (
        <Flex
          align={{ base: "flex-start", sm: "center" }}
          justify="space-between"
          direction={{ base: "column", sm: "row" }}
          gap={3}
          borderY="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
          py={4}
        >
          <Text fontSize="sm" color={EDITORIAL_TOKENS.colors.inkMuted}>
            {error}
          </Text>
          <Button
            size="xs"
            variant="editorialOutline"
            leftIcon={<Icon as={FiRefreshCw} boxSize={3} />}
            isDisabled={cooldownSeconds > 0}
            onClick={() => handleGenerateInsights(false)}
          >
            {cooldownSeconds > 0 ? `Wait ${cooldownSeconds}s` : "Retry"}
          </Button>
        </Flex>
      ) : !insights ? (
        <Flex
          align={{ base: "flex-start", sm: "center" }}
          justify="space-between"
          direction={{ base: "column", sm: "row" }}
          gap={4}
          borderY="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
          py={4}
        >
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.serif}
            fontSize="sm"
            color={EDITORIAL_TOKENS.colors.inkMuted}
          >
            Want a spoiler-free curator&apos;s hook, pacing read, and mood tags
            for this edition?
          </Text>
          <Button
            size="sm"
            variant="editorial"
            flexShrink={0}
            leftIcon={<Icon as={FiZap} boxSize={3.5} />}
            isDisabled={cooldownSeconds > 0}
            onClick={() => handleGenerateInsights(false)}
          >
            {cooldownSeconds > 0
              ? `Wait ${cooldownSeconds}s`
              : "Ask Jawa for Notes"}
          </Button>
        </Flex>
      ) : (
        <Stack spacing={5}>
          {/* Natural Reading Prose Pull-Quote */}
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.serif}
            fontStyle="italic"
            fontSize="16px"
            lineHeight="1.8"
            color={EDITORIAL_TOKENS.colors.ink}
          >
            &ldquo;{insights.hook}&rdquo;
          </Text>

          <SimpleGrid
            columns={{ base: 1, md: 2 }}
            spacing={6}
            pt={4}
            borderTop="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            {/* Best For */}
            {insights.bestFor.length > 0 && (
              <Box>
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.display}
                  fontSize="sm"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.ink}
                  mb={2}
                >
                  Best For
                </Text>
                <Stack spacing={2}>
                  {insights.bestFor.map((item) => (
                    <Text
                      key={item}
                      fontFamily={EDITORIAL_TOKENS.fonts.serif}
                      fontSize="sm"
                      lineHeight="1.65"
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      pb={1.5}
                      borderBottom="1px solid"
                      borderColor={EDITORIAL_TOKENS.colors.borderSubtle}
                      _last={{ borderBottom: "none", pb: 0 }}
                    >
                      {item}
                    </Text>
                  ))}
                </Stack>
              </Box>
            )}

            {/* Atmosphere & Mood */}
            {insights.vibes.length > 0 && (
              <Box>
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.display}
                  fontSize="sm"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.ink}
                  mb={2}
                >
                  Atmosphere &amp; Mood
                </Text>
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.serif}
                  fontSize="sm"
                  lineHeight="1.85"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                >
                  {insights.vibes.join(", ")}
                </Text>
              </Box>
            )}
          </SimpleGrid>

          {/* Clean Inline Links for Similar Moods */}
          {insights.similarQueries.length > 0 && (
            <Box
              pt={3.5}
              borderTop="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
            >
              <Wrap spacingX={4} spacingY={1.5} align="center">
                <WrapItem>
                  <Text
                    fontSize="xs"
                    fontWeight={600}
                    color={EDITORIAL_TOKENS.colors.inkSubtle}
                  >
                    Similar moods:
                  </Text>
                </WrapItem>
                {insights.similarQueries.map((query) => (
                  <WrapItem key={query}>
                    <Button
                      as={NextLink}
                      href={`/jawa-search/${encodeURIComponent(query)}`}
                      variant="link"
                      size="xs"
                      fontWeight={500}
                      color={EDITORIAL_TOKENS.colors.ink}
                      textDecoration="underline"
                      textDecorationColor={EDITORIAL_TOKENS.colors.borderStrong}
                      textUnderlineOffset="3px"
                      _hover={{
                        color: EDITORIAL_TOKENS.colors.accent,
                        textDecorationColor: EDITORIAL_TOKENS.colors.accent,
                      }}
                    >
                      {query}
                    </Button>
                  </WrapItem>
                ))}
              </Wrap>
            </Box>
          )}
        </Stack>
      )}
    </Box>
  );
}

export default JawaInsightsCard;
