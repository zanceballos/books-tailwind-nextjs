import React, { useEffect, useRef, useState } from "react";
import Head from "next/head";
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
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { AnimatePresence, motion } from "framer-motion";
import { FiSearch, FiX } from "react-icons/fi";
import type { Book } from "../lib/googleBooks";
import {
  fetchVibeSearch,
  isRateLimitError,
  JAWA_RATE_LIMIT_MESSAGE,
  MAX_AI_PROMPT_CHARS,
} from "../lib/aiClient";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import { BookCard, BookCardSkeleton } from "../components/BookUI/BookCard";
import { JawaScavengingLoader } from "../components/JawaScavengingLoader";
import { JawaMascot, type JawaMood } from "../components/mascots/JawaMascot";
import { useEditorialToast } from "../components/ui/ToastProvider";
import {
  StaggerGrid,
  StaggerItem,
  useHydratedReducedMotion,
} from "../components/motion/MotionPrimitives";

const MotionBox = motion(Box);

const CATEGORY_OPTIONS = [
  { label: "All Curated", value: "" },
  { label: "Fantasy", value: "fantasy" },
  { label: "Sci-Fi", value: "science fiction" },
  { label: "Thriller", value: "thriller" },
  { label: "Mystery", value: "mystery" },
  { label: "Romance", value: "romance" },
  { label: "Non-Fiction", value: "nonfiction" },
  { label: "Classics", value: "classics" },
  { label: "Self-Growth", value: "self-help" },
  { label: "History", value: "history" },
];

const VIBE_STARTERS = [
  "Cozy rainy-day mystery under 250 pages",
  "Atmospheric autumn campus mystery",
  "Hopeful sci-fi about found family",
  "Short philosophical novels",
];

export default function ExplorePage() {
  const router = useRouter();
  const reduced = useHydratedReducedMotion();
  const toast = useEditorialToast();

  const [mode, setMode] = useState<"catalog" | "vibe">("catalog");
  const [searchText, setSearchText] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [inauthor, setInauthor] = useState("");
  const [orderBy, setOrderBy] = useState<"relevance" | "newest">("relevance");
  const [freeOnly, setFreeOnly] = useState(false);
  const [langRestrict, setLangRestrict] = useState("en");

  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasSearchedVibe, setHasSearchedVibe] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const [curatorNote, setCuratorNote] = useState<string | null>(null);
  const [jawaMood, setJawaMood] = useState<JawaMood>("idle");
  const [revealKey, setRevealKey] = useState(0);
  const activeVibeRequestRef = useRef(0);
  const vibeAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    return () => {
      vibeAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!router.isReady) return;
    const qParam = typeof router.query.q === "string" ? router.query.q : "";
    const subjParam =
      typeof router.query.subject === "string" ? router.query.subject : "";
    const authorParam =
      typeof router.query.inauthor === "string" ? router.query.inauthor : "";
    const orderParam =
      router.query.orderBy === "newest" ? "newest" : "relevance";
    const modeParam = router.query.mode === "vibe" ? "vibe" : "catalog";

    setMode(modeParam);
    setSubject(subjParam);
    setInauthor(authorParam);
    setOrderBy(orderParam);
    if (qParam) {
      setSearchText(qParam);
      setSubmittedQuery(qParam);
    } else if (modeParam === "catalog") {
      setSearchText("");
      setSubmittedQuery("");
    }
  }, [router.isReady, router.query]);

  useEffect(() => {
    if (!router.isReady || mode !== "catalog") return;

    const controller = new AbortController();
    const fetchCatalog = async () => {
      setLoading(true);
      setError(null);
      setCuratorNote(null);

      try {
        const params = new URLSearchParams();
        if (submittedQuery.trim()) params.set("q", submittedQuery.trim());
        if (subject) params.set("subject", subject);
        if (inauthor) params.set("inauthor", inauthor);
        if (!submittedQuery.trim() && !subject && !inauthor) {
          params.set("q", "award winning literature");
        }
        params.set("orderBy", orderBy);
        if (freeOnly) params.set("filter", "free-ebooks");
        if (langRestrict !== "all") params.set("langRestrict", langRestrict);
        params.set("maxResults", "16");

        const res = await fetch(`/api/books/discover?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Failed to fetch curated books");
        const data = await res.json();
        setBooks(Array.isArray(data.books) ? data.books : []);
        setRevealKey((k) => k + 1);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError("Could not load books right now. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchCatalog();
    return () => controller.abort();
  }, [
    router.isReady,
    mode,
    submittedQuery,
    subject,
    inauthor,
    orderBy,
    freeOnly,
    langRestrict,
  ]);

  const runVibeSearch = async (promptText: string, forceRefresh = false) => {
    const clean = promptText.trim();
    if (!clean || cooldownSeconds > 0) return;

    vibeAbortRef.current?.abort();
    const controller = new AbortController();
    vibeAbortRef.current = controller;

    const requestId = ++activeVibeRequestRef.current;
    const startedAt = Date.now();
    setHasSearchedVibe(true);
    setLoading(true);
    setJawaMood("searching");
    setError(null);
    setCuratorNote(null);

    try {
      const result = await fetchVibeSearch(clean, {
        langRestrict: langRestrict === "all" ? undefined : langRestrict,
        forceRefresh,
        signal: controller.signal,
      });

      const elapsed = Date.now() - startedAt;
      const minStageMs = reduced ? 0 : 480;
      if (elapsed < minStageMs) {
        await new Promise((resolve) =>
          setTimeout(resolve, minStageMs - elapsed)
        );
      }

      if (activeVibeRequestRef.current !== requestId || controller.signal.aborted)
        return;

      const foundBooks = Array.isArray(result.books) ? result.books : [];
      setCuratorNote(result.curatorNote || null);
      setBooks(foundBooks);
      setRevealKey((k) => k + 1);
      setJawaMood(foundBooks.length > 0 ? "excited" : "searching");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      if (activeVibeRequestRef.current !== requestId) return;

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
            : "Jawa AI mood search is temporarily unavailable."
        );
      }
      setBooks([]);
      setJawaMood("confused");
    } finally {
      if (activeVibeRequestRef.current === requestId) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (jawaMood !== "excited") return;
    const timer = setTimeout(() => setJawaMood("idle"), 3600);
    return () => clearTimeout(timer);
  }, [jawaMood]);

  // Only trigger AI vibe search on mount when an explicit query is present in the URL.
  // Toggling to "Ask Jawa" manually waits for an explicit click or submit (0 unintended AI calls).
  useEffect(() => {
    if (!router.isReady || mode !== "vibe") return;
    const explicitPrompt = submittedQuery.trim();
    if (explicitPrompt) {
      setSearchText(explicitPrompt);
      runVibeSearch(explicitPrompt);
    } else {
      setLoading(false);
      setError(null);
      setCuratorNote(null);
      setBooks([]);
      setHasSearchedVibe(false);
      setJawaMood("idle");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady, mode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchText.trim();
    if (!cleaned) return;
    if (mode === "vibe") {
      if (cooldownSeconds > 0) return;
      runVibeSearch(cleaned);
    } else {
      setSubmittedQuery(cleaned);
    }
  };

  return (
    <>
      <Head>
        <title>
          {mode === "vibe"
            ? "Describe Your Reading Mood · Bookify"
            : "Explore Library · Bookify"}
        </title>
      </Head>

      <Stack spacing={7}>
        {/* Header Row */}
        <Flex
          direction={{ base: "column", md: "row" }}
          align={{ base: "flex-start", md: "flex-end" }}
          justify="space-between"
          gap={4}
        >
          {mode === "vibe" ? (
            <HStack spacing={3.5} align="center">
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
                  lineHeight="1.1"
                >
                  Describe Your Reading Mood
                </Heading>
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.serif}
                  fontSize="sm"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  mt={1}
                >
                  Tell Jawa the setting, pace, or feeling you want to read
                  tonight.
                </Text>
              </Box>
            </HStack>
          ) : (
            <Box>
              <Heading
                as="h1"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize={{ base: "2xl", md: "4xl" }}
                color={EDITORIAL_TOKENS.colors.ink}
              >
                {inauthor
                  ? `Books by ${inauthor}`
                  : subject
                  ? `Explore ${subject.charAt(0).toUpperCase() + subject.slice(1)}`
                  : "Explore the Library"}
              </Heading>
            </Box>
          )}

          {/* Mode Toggle: Catalog vs Ask Jawa */}
          <HStack
            bg={EDITORIAL_TOKENS.colors.surface}
            p={1}
            borderRadius="full"
            border="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
            flexShrink={0}
          >
            <Button
              size="sm"
              borderRadius="full"
              variant={mode === "catalog" ? "editorialInk" : "ghost"}
              color={
                mode === "catalog"
                  ? EDITORIAL_TOKENS.colors.inkBtnText
                  : EDITORIAL_TOKENS.colors.inkMuted
              }
              onClick={() => setMode("catalog")}
            >
              Catalog
            </Button>
            <Button
              size="sm"
              borderRadius="full"
              variant={mode === "vibe" ? "editorial" : "ghost"}
              color={
                mode === "vibe"
                  ? EDITORIAL_TOKENS.colors.accentInk
                  : EDITORIAL_TOKENS.colors.inkMuted
              }
              onClick={() => setMode("vibe")}
            >
              Ask Jawa
            </Button>
          </HStack>
        </Flex>

        {/* Flat Editorial Search Bar */}
        <Box>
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
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                maxLength={mode === "vibe" ? MAX_AI_PROMPT_CHARS : 200}
                placeholder={
                  mode === "vibe"
                    ? "e.g. Cozy rainy-day mystery under 250 pages..."
                    : "Filter by keyword, title, author, or ISBN..."
                }
                borderRadius="12px"
                bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                border="1px solid"
                borderColor={EDITORIAL_TOKENS.colors.border}
                color={EDITORIAL_TOKENS.colors.ink}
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
                  isDisabled={
                    mode === "vibe" && (loading || cooldownSeconds > 0)
                  }
                >
                  {mode === "vibe"
                    ? cooldownSeconds > 0
                      ? `Wait ${cooldownSeconds}s`
                      : "Curate"
                    : "Search"}
                </Button>
              </InputRightElement>
            </InputGroup>
          </Box>

          {mode === "vibe" ? (
            <Wrap spacingX={4} spacingY={1.5} mt={3} align="center">
              <WrapItem>
                <Text
                  fontSize="xs"
                  color={EDITORIAL_TOKENS.colors.inkSubtle}
                  fontWeight={500}
                >
                  Try:
                </Text>
              </WrapItem>
              {VIBE_STARTERS.map((starter) => (
                <WrapItem key={starter}>
                  <Button
                    variant="link"
                    size="xs"
                    fontWeight={500}
                    color={EDITORIAL_TOKENS.colors.inkMuted}
                    textDecoration="underline"
                    textDecorationColor={EDITORIAL_TOKENS.colors.borderStrong}
                    textUnderlineOffset="3px"
                    isDisabled={loading || cooldownSeconds > 0}
                    _hover={{
                      color: EDITORIAL_TOKENS.colors.accent,
                      textDecorationColor: EDITORIAL_TOKENS.colors.accent,
                    }}
                    onClick={() => {
                      setSearchText(starter);
                      runVibeSearch(starter);
                    }}
                  >
                    {starter}
                  </Button>
                </WrapItem>
              ))}
            </Wrap>
          ) : (
            <Box mt={5}>
              {/* Editorial Underline Category Tabs (Zero Pill Overload) */}
              <Flex
                gap={5}
                overflowX="auto"
                borderBottom="1px solid"
                borderColor={EDITORIAL_TOKENS.colors.border}
                className="editorial-scroll"
              >
                {CATEGORY_OPTIONS.map((cat) => {
                  const active =
                    subject.toLowerCase() === cat.value.toLowerCase();
                  return (
                    <Box
                      key={cat.label}
                      as="button"
                      type="button"
                      flexShrink={0}
                      pb={2.5}
                      fontSize="sm"
                      fontWeight={active ? 600 : 500}
                      color={
                        active
                          ? EDITORIAL_TOKENS.colors.ink
                          : EDITORIAL_TOKENS.colors.inkMuted
                      }
                      borderBottom="2px solid"
                      borderColor={
                        active ? EDITORIAL_TOKENS.colors.accent : "transparent"
                      }
                      mb="-1px"
                      transition="color 0.15s ease, border-color 0.15s ease"
                      _hover={{ color: EDITORIAL_TOKENS.colors.ink }}
                      onClick={() => setSubject(cat.value)}
                    >
                      {cat.label}
                    </Box>
                  );
                })}
              </Flex>

              {/* Secondary Controls: Sort, Free eBooks, Language, Author filter */}
              <Flex
                mt={3.5}
                align="center"
                justify="space-between"
                gap={4}
                flexWrap="wrap"
              >
                <HStack spacing={4} flexWrap="wrap">
                  <HStack spacing={2}>
                    <Text
                      fontSize="xs"
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      fontWeight={500}
                    >
                      Sort
                    </Text>
                    <Select
                      size="xs"
                      w="124px"
                      borderRadius="md"
                      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                      value={orderBy}
                      onChange={(e) =>
                        setOrderBy(e.target.value as "relevance" | "newest")
                      }
                    >
                      <option value="relevance">Relevance</option>
                      <option value="newest">Newest</option>
                    </Select>
                  </HStack>

                  <HStack spacing={2}>
                    <Text
                      fontSize="xs"
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      fontWeight={500}
                    >
                      Language
                    </Text>
                    <Select
                      size="xs"
                      w="112px"
                      borderRadius="md"
                      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                      value={langRestrict}
                      onChange={(e) => setLangRestrict(e.target.value)}
                    >
                      <option value="en">English</option>
                      <option value="all">Any</option>
                      <option value="fr">French</option>
                      <option value="es">Spanish</option>
                      <option value="de">German</option>
                      <option value="ja">Japanese</option>
                    </Select>
                  </HStack>

                  <HStack spacing={2}>
                    <Switch
                      id="free-ebooks-toggle"
                      size="sm"
                      colorScheme="fig"
                      isChecked={freeOnly}
                      onChange={(e) => setFreeOnly(e.target.checked)}
                    />
                    <Text
                      as="label"
                      htmlFor="free-ebooks-toggle"
                      fontSize="xs"
                      fontWeight={500}
                      color={EDITORIAL_TOKENS.colors.ink}
                      cursor="pointer"
                    >
                      Free eBooks Only
                    </Text>
                  </HStack>
                </HStack>

                {inauthor && (
                  <HStack spacing={1.5} fontSize="xs">
                    <Text color={EDITORIAL_TOKENS.colors.inkMuted}>
                      Author:{" "}
                      <Text
                        as="span"
                        fontWeight={600}
                        color={EDITORIAL_TOKENS.colors.ink}
                      >
                        {inauthor}
                      </Text>
                    </Text>
                    <Button
                      size="xs"
                      variant="ghost"
                      p={0}
                      minW="auto"
                      h="auto"
                      color={EDITORIAL_TOKENS.colors.inkSubtle}
                      _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
                      onClick={() => setInauthor("")}
                      aria-label="Clear author filter"
                    >
                      <Icon as={FiX} boxSize={3.5} />
                    </Button>
                  </HStack>
                )}
              </Flex>
            </Box>
          )}
        </Box>

        {/* Results / Scavenging Choreography */}
        <AnimatePresence mode="wait">
          {loading ? (
            mode === "vibe" ? (
              <JawaScavengingLoader key="jawa-scavenging-stage" />
            ) : (
              <MotionBox
                key="catalog-skeletons"
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              >
                <SimpleGrid
                  columns={{ base: 2, sm: 3, md: 4, xl: 5 }}
                  spacing={{ base: 4, md: 6 }}
                >
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <BookCardSkeleton key={idx} />
                  ))}
                </SimpleGrid>
              </MotionBox>
            )
          ) : error ? (
            <MotionBox
              key="explore-error"
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              py={10}
              px={6}
              textAlign="center"
              borderY="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
            >
              <Box mb={3}>
                <JawaMascot mood="confused" size={118} />
              </Box>
              <Text
                fontSize="md"
                color={EDITORIAL_TOKENS.colors.inkMuted}
                mb={4}
              >
                {error}
              </Text>
              <Button
                size="sm"
                variant="editorial"
                isDisabled={mode === "vibe" && cooldownSeconds > 0}
                onClick={() =>
                  mode === "vibe"
                    ? runVibeSearch(searchText, false)
                    : setSubmittedQuery((prev) => `${prev}`)
                }
              >
                {mode === "vibe" && cooldownSeconds > 0
                  ? `Try Again in ${cooldownSeconds}s`
                  : "Try Again"}
              </Button>
            </MotionBox>
          ) : (
            <MotionBox
              key={`results-${mode}-${revealKey}`}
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
                      Jawa&apos;s Pick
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
                      <JawaMascot
                        mood={mode === "vibe" && !hasSearchedVibe ? "idle" : "searching"}
                        size={142}
                      />
                    </Box>
                    <Heading
                      as="h3"
                      fontFamily={EDITORIAL_TOKENS.fonts.display}
                      fontSize="xl"
                      mb={1.5}
                    >
                      {mode === "vibe" && !hasSearchedVibe
                        ? "Ready to scavenge the shelves"
                        : "No luck in the dunes!"}
                    </Heading>
                    <Text
                      fontSize="sm"
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      maxW="420px"
                    >
                      {mode === "vibe" && !hasSearchedVibe
                        ? "Describe a reading mood above or pick one of the starter prompts to ask Jawa."
                        : "Try another title, author, or mood."}
                    </Text>
                  </Flex>
                ) : (
                  <StaggerGrid
                    immediate
                    enableLayout
                    staggerDelay={mode === "vibe" ? 0.07 : 0.045}
                  >
                    <SimpleGrid
                      columns={{ base: 2, sm: 3, md: 4, xl: 5 }}
                      spacing={{ base: 4, md: 6 }}
                    >
                      {books.map((book, idx) => (
                        <StaggerItem
                          key={book.id}
                          springReveal={mode === "vibe"}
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
