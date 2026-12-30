import React, { useEffect, useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { AnimatePresence, motion } from "framer-motion";
import { FiSearch } from "react-icons/fi";
import {
  hasAnyAiKey,
  isVibePromptCached,
  searchBooksByVibe,
} from "../../lib/ai";
import { searchCuratedBooks } from "../../lib/googleBooks";
import {
  JAWA_RATE_LIMIT_MESSAGE,
  MAX_AI_PROMPT_CHARS,
} from "../../lib/aiClient";
import {
  checkRateLimit,
  stripControlChars,
} from "../../lib/rateLimit";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookCard } from "../../components/BookUI/BookCard";
import { JawaScavengingLoader } from "../../components/JawaScavengingLoader";
import { JawaMascot } from "../../components/mascots/JawaMascot";
import { trackSearchQuery } from "../../lib/activityTracker";
import { SeoHead } from "../../components/Global/SeoHead";
import { useEditorialToast } from "../../components/ui/ToastProvider";
import {
  StaggerGrid,
  StaggerItem,
  useHydratedReducedMotion,
} from "../../components/motion/MotionPrimitives";

const MotionBox = motion(Box);

export default function JawaSearchPage({
  prompt = "",
  curatorNote = "",
  books = [],
  rateLimited = false,
  retryAfter = 0,
}) {
  const router = useRouter();
  const reduced = useHydratedReducedMotion();
  const toast = useEditorialToast();
  const [moodInput, setMoodInput] = useState(prompt);

  useEffect(() => {
    if (prompt) {
      trackSearchQuery(prompt, { source: "jawa_search_page" });
    }
  }, [prompt]);
  const [searching, setSearching] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(
    rateLimited ? Math.min(Math.max(retryAfter, 15), 120) : 0
  );
  const [jawaMood, setJawaMood] = useState(
    rateLimited ? "rate_limited" : books.length > 0 ? "excited" : "empty"
  );

  useEffect(() => {
    setMoodInput(prompt);
    setSearching(false);
    setJawaMood(
      rateLimited ? "rate_limited" : books.length > 0 ? "excited" : "empty"
    );
    if (rateLimited) {
      setCooldownSeconds(Math.min(Math.max(retryAfter || 60, 15), 120));
      toast({
        title: "Uttini! Sandcrawler cooling down",
        description: JAWA_RATE_LIMIT_MESSAGE,
        status: "warning",
        icon: "jawa",
        duration: 5000,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompt, books.length, rateLimited, retryAfter]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    if (jawaMood !== "excited") return;
    const timer = setTimeout(() => setJawaMood("idle"), 3600);
    return () => clearTimeout(timer);
  }, [jawaMood]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = moodInput.trim();
    if (!cleaned || cooldownSeconds > 0) return;
    setSearching(true);
    setJawaMood("searching");
    router.push(
      `/jawa-search/${encodeURIComponent(cleaned.slice(0, MAX_AI_PROMPT_CHARS))}`
    );
  };

  return (
    <>
      <SeoHead
        title={`Jawa AI: ${prompt} · JawaShelf`}
        description={`Curated book recommendations for "${prompt}" on JawaShelf.`}
        canonicalPath={
          prompt ? `/jawa-search/${encodeURIComponent(prompt)}` : "/explore"
        }
        noindex={Boolean(rateLimited) || books.length === 0}
      />

      <Stack spacing={7}>
        {/* Clean, Flat Editorial Header with Jawa Mascot */}
        <Box>
          <HStack spacing={3.5} align="center" mb={4}>
            <Box flexShrink={0}>
              <JawaMascot
                mood={jawaMood}
                size={68}
                showBadge={false}
                ariaLabel={`Jawa AI mascot (${jawaMood})`}
              />
            </Box>
            <Box>
              <Heading
                as="h1"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize={{ base: "2xl", md: "4xl" }}
                color={EDITORIAL_TOKENS.colors.ink}
                lineHeight="1.12"
              >
                &ldquo;{prompt}&rdquo;
              </Heading>
              <Text
                fontFamily={EDITORIAL_TOKENS.fonts.serif}
                fontSize="sm"
                color={EDITORIAL_TOKENS.colors.inkMuted}
                mt={1}
              >
                {rateLimited
                  ? "Showing direct catalog matches while Jawa takes a quick breather"
                  : "Mood curation from the archives"}
              </Text>
            </Box>
          </HStack>

          <Box as="form" onSubmit={handleSubmit}>
            <InputGroup size="lg">
              <InputLeftElement pointerEvents="none" h="100%">
                <Icon
                  as={FiSearch}
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  boxSize={4}
                />
              </InputLeftElement>
              <Input
                value={moodInput}
                onChange={(e) => setMoodInput(e.target.value)}
                maxLength={MAX_AI_PROMPT_CHARS}
                placeholder="Try another reading mood, setting, or feeling..."
                bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                border="1px solid"
                borderColor={EDITORIAL_TOKENS.colors.border}
                color={EDITORIAL_TOKENS.colors.ink}
                borderRadius="12px"
                fontSize="sm"
                pr="128px"
                _hover={{ borderColor: EDITORIAL_TOKENS.colors.borderStrong }}
                _focus={{
                  borderColor: EDITORIAL_TOKENS.colors.accent,
                  boxShadow: "none",
                }}
                _focusVisible={{
                  borderColor: EDITORIAL_TOKENS.colors.accent,
                  boxShadow: "none",
                }}
              />
              <InputRightElement width="auto" h="100%" pr={1.5}>
                <Button
                  type="submit"
                  size="sm"
                  variant="editorial"
                  px={5}
                  isDisabled={searching || cooldownSeconds > 0}
                >
                  {cooldownSeconds > 0 ? `Wait ${cooldownSeconds}s` : "Curate"}
                </Button>
              </InputRightElement>
            </InputGroup>
          </Box>
        </Box>

        {/* Scavenging Stage -> Curated Editorial Reveal */}
        <AnimatePresence mode="wait">
          {searching ? (
            <JawaScavengingLoader key="jawa-search-scavenging" />
          ) : (
            <MotionBox
              key={`jawa-results-${prompt}`}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.2 }}
            >
              <Stack spacing={7}>
                {/* Flat Hairline-Ruled Editorial Pull-Quote Curator's Note */}
                {curatorNote && (
                  <MotionBox
                    initial={reduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: reduced ? 0 : 0.36,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    borderTop="1px solid"
                    borderBottom="1px solid"
                    borderColor={EDITORIAL_TOKENS.colors.border}
                    py={5}
                    px={{ base: 1, md: 2 }}
                  >
                    <Text
                      fontFamily={EDITORIAL_TOKENS.fonts.serif}
                      fontStyle="italic"
                      fontSize={{ base: "md", md: "17px" }}
                      lineHeight="1.78"
                      color={EDITORIAL_TOKENS.colors.ink}
                      maxW="760px"
                    >
                      &ldquo;{curatorNote}&rdquo;
                    </Text>
                    <Text
                      fontSize="xs"
                      fontWeight={600}
                      color={EDITORIAL_TOKENS.colors.accent}
                      mt={2.5}
                    >
                      {rateLimited ? "Catalog Fallback" : "Jawa's Pick"}
                    </Text>
                  </MotionBox>
                )}

                {books.length === 0 ? (
                  <Flex
                    direction="column"
                    align="center"
                    justify="center"
                    borderY="1px solid"
                    borderColor={EDITORIAL_TOKENS.colors.border}
                    py={12}
                    px={6}
                    textAlign="center"
                  >
                    <Box mb={3}>
                      <JawaMascot mood="searching" size={146} />
                    </Box>
                    <Heading
                      as="h2"
                      fontFamily={EDITORIAL_TOKENS.fonts.display}
                      fontSize="xl"
                      mb={2}
                    >
                      No luck in the dunes!
                    </Heading>
                    <Text
                      fontSize="sm"
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      mb={5}
                      maxW="420px"
                    >
                      Try another title, author, or mood.
                    </Text>
                    <Button
                      as={NextLink}
                      href={`/search/books/${encodeURIComponent(prompt)}`}
                      variant="editorialOutline"
                      size="sm"
                      leftIcon={<Icon as={FiSearch} />}
                    >
                      Run Direct Catalog Search
                    </Button>
                  </Flex>
                ) : (
                  <StaggerGrid immediate enableLayout staggerDelay={0.07}>
                    <SimpleGrid
                      columns={{ base: 2, sm: 3, md: 4, xl: 5 }}
                      spacing={{ base: 4, md: 6 }}
                    >
                      {books.map((book, idx) => (
                        <StaggerItem
                          key={book.id}
                          springReveal
                          hoverLift
                          enableLayout
                        >
                          <BookCard book={book} matIndex={idx} />
                        </StaggerItem>
                      ))}
                    </SimpleGrid>
                  </StaggerGrid>
                )}
              </Stack>
            </MotionBox>
          )}
        </AnimatePresence>
      </Stack>
    </>
  );
}

export async function getServerSideProps(context) {
  const paramQuery = context.params?.query;
  const rawQuery = Array.isArray(paramQuery)
    ? typeof paramQuery[0] === "string"
      ? paramQuery[0]
      : ""
    : typeof paramQuery === "string"
    ? paramQuery
    : "";
  const cleaned = stripControlChars(rawQuery.replace(/-/g, " ")).slice(
    0,
    MAX_AI_PROMPT_CHARS
  );
  const prompt = cleaned || "literary fiction";

  let rateLimited = false;
  let retryAfter = 0;

  try {
    if (hasAnyAiKey()) {
      const cachedHit = isVibePromptCached(prompt);
      const limitCheck = cachedHit
        ? { allowed: true, retryAfterSeconds: 0 }
        : await checkRateLimit(context.req, "vibe-search");

      if (limitCheck.allowed) {
        const result = await searchBooksByVibe(prompt, { maxPerQuery: 6 });
        return {
          props: {
            prompt,
            curatorNote:
              typeof result?.curatorNote === "string"
                ? result.curatorNote
                : `Curated editions matching "${prompt}".`,
            books: Array.isArray(result?.books) ? result.books : [],
            rateLimited: false,
            retryAfter: 0,
          },
        };
      }

      rateLimited = true;
      retryAfter = Number.isFinite(limitCheck.retryAfterSeconds)
        ? limitCheck.retryAfterSeconds
        : 60;
      context.res?.setHeader?.("Retry-After", String(retryAfter));
      context.res?.setHeader?.("Cache-Control", "no-store");
    }
  } catch (error) {
    console.error("[AI] Jawa SSR fallback to direct Google Books search:", error);
    context.res?.setHeader?.("Cache-Control", "no-store");
  }

  let fallbackBooks = [];
  try {
    const books = await searchCuratedBooks(prompt, { limit: 16 });
    fallbackBooks = Array.isArray(books) ? books : [];
  } catch (error) {
    console.error("[GoogleBooks] Jawa SSR fallback search failed:", error);
    context.res?.setHeader?.("Cache-Control", "no-store");
    fallbackBooks = [];
  }

  if (rateLimited || fallbackBooks.length === 0) {
    context.res?.setHeader?.("Cache-Control", "no-store");
  }

  return {
    props: {
      prompt,
      curatorNote: rateLimited
        ? JAWA_RATE_LIMIT_MESSAGE
        : `Curated editions matching "${prompt}".`,
      books: fallbackBooks,
      rateLimited,
      retryAfter,
    },
  };
}
