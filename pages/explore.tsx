import React, { useEffect, useRef, useState } from "react";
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
import { BlindDateCard } from "../components/Explore/BlindDateCard";
import { JawaScavengingLoader } from "../components/JawaScavengingLoader";
import { JawaMascot, type JawaMood } from "../components/mascots/JawaMascot";
import { SeoHead } from "../components/Global/SeoHead";
import { GENRES } from "../lib/genres";
import { SourceTransparencyPill } from "../components/ui/SourceTransparencyPill";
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
  "Books that feel like Clair Obscur: Expedition 33 or Interstellar",
  "Cozy rainy-day mystery under 250 pages",
  "Atmospheric autumn campus mystery",
  "Studio Ghibli quiet fantasy vibes",
];

type SearchStatus =
  | "idle"
  | "loading"
  | "loaded"
  | "empty"
  | "error"
  | "rate_limited";

export default function ExplorePage() {
  const router = useRouter();
  const reduced = useHydratedReducedMotion();
  const toast = useEditorialToast();

  const [mode, setMode] = useState<"catalog" | "vibe">("catalog");
  const [searchText, setSearchText] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [inauthor, setInauthor] = useState("");
  const [orderBy, setOrderBy] = useState<"relevance" | "newest">("newest");
  const [freeOnly, setFreeOnly] = useState(false);
  const [langRestrict, setLangRestrict] = useState("en");

  const [books, setBooks] = useState<Book[]>([]);
  const [status, setStatus] = useState<SearchStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [retryTick, setRetryTick] = useState(0);

  const [curatorNote, setCuratorNote] = useState<string | null>(null);
  const [curatorCached, setCuratorCached] = useState(false);
  const [jawaMood, setJawaMood] = useState<JawaMood>("idle");
  const [revealKey, setRevealKey] = useState(0);
  const activeVibeRequestRef = useRef(0);
  const activeCatalogRequestRef = useRef(0);
  const vibeAbortRef = useRef<AbortController | null>(null);
  const loading = status === "loading";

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
      router.query.orderBy === "relevance" ? "relevance" : "newest";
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
    const requestId = ++activeCatalogRequestRef.current;

    const fetchCatalog = async () => {
      setStatus("loading");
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

        if (activeCatalogRequestRef.current !== requestId || controller.signal.aborted) {
          return;
        }

        if (res.status === 429) {
          const retryHeader = Number.parseInt(res.headers.get("retry-after") || "60", 10);
          setCooldownSeconds(Number.isFinite(retryHeader) ? Math.min(retryHeader, 120) : 60);
          setError(JAWA_RATE_LIMIT_MESSAGE);
          setBooks([]);
          setStatus("rate_limited");
          setJawaMood("rate_limited");
          return;
        }

        if (!res.ok) {
          const payload = await res.json().catch(() => null);
          setError(payload?.message || "Could not load books right now. Please try again.");
          setBooks([]);
          setStatus("error");
          setJawaMood("error");
          return;
        }

        const data = await res.json();
        if (activeCatalogRequestRef.current !== requestId || controller.signal.aborted) {
          return;
        }

        const foundBooks = Array.isArray(data.books) ? data.books : [];
        setBooks(foundBooks);
        setRevealKey((k) => k + 1);
        setStatus(foundBooks.length > 0 ? "loaded" : "empty");
        setJawaMood(foundBooks.length > 0 ? "success" : "empty");
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        if (activeCatalogRequestRef.current !== requestId) return;
        setError("Could not load books right now. Please try again.");
        setBooks([]);
        setStatus("error");
        setJawaMood("error");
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
    retryTick,
  ]);

  const runVibeSearch = async (promptText: string, forceRefresh = false) => {
    const clean = promptText.trim();
    if (!clean || cooldownSeconds > 0) return;

    vibeAbortRef.current?.abort();
    const controller = new AbortController();
    vibeAbortRef.current = controller;

    const requestId = ++activeVibeRequestRef.current;
    const startedAt = Date.now();
    setStatus("loading");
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
      setCuratorCached(Boolean(result.cached));
      setBooks(foundBooks);
      setRevealKey((k) => k + 1);
      setStatus(foundBooks.length > 0 ? "loaded" : "empty");
      setJawaMood(foundBooks.length > 0 ? "excited" : "empty");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      if (activeVibeRequestRef.current !== requestId) return;

      if (isRateLimitError(err)) {
        const waitSec = Math.min(err.retryAfter || 60, 120);
        setCooldownSeconds(waitSec);
        const msg = err.message || JAWA_RATE_LIMIT_MESSAGE;
        setError(msg);
        setStatus("rate_limited");
        setJawaMood("rate_limited");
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
        setStatus("error");
        setJawaMood("error");
      }
      setBooks([]);
    }
  };

  useEffect(() => {
    if (jawaMood !== "excited" && jawaMood !== "success") return;
    const timer = setTimeout(() => setJawaMood("idle"), 3000);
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
      setStatus("idle");
      setError(null);
      setCuratorNote(null);
      setBooks([]);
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
      <SeoHead
        title={
          mode === "vibe"
            ? "Jawa AI Book Search — JawaShelf"
            : "Explore Library — JawaShelf"
        }
        description={
          mode === "vibe"
            ? "Describe a mood, plot, or cross-media vibe and let Jawa turn it into tailored book recommendations."
            : "Browse curated genres, sort by latest releases, and filter English or free eBooks across the live catalog."
        }
        canonicalPath="/explore"
      />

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
                <HStack spacing={2} flexWrap="wrap">
                  <Heading
                    as="h1"
                    fontFamily={EDITORIAL_TOKENS.fonts.display}
                    fontSize={{ base: "2xl", md: "4xl" }}
                    color={EDITORIAL_TOKENS.colors.ink}
                    lineHeight="1.1"
                  >
                    Describe Your Reading Mood
                  </Heading>
                  <SourceTransparencyPill
                    source={
                      curatorNote && curatorCached
                        ? "AI summary / cached"
                        : "AI summary"
                    }
                  />
                </HStack>
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.serif}
                  fontSize="sm"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  mt={1}
                >
                  Enter a mood, movie, anime, game, or song vibe—Jawa translates
                  it into verified book queries.
                </Text>
              </Box>
            </HStack>
          ) : (
            <HStack spacing={2.5} flexWrap="wrap">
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
              <SourceTransparencyPill source="Live catalog" />
            </HStack>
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
                    ? "e.g. Like Clair Obscur: Expedition 33, Interstellar, or a rainy cozy mystery..."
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
                      w="136px"
                      borderRadius="md"
                      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                      value={orderBy}
                      onChange={(e) =>
                        setOrderBy(e.target.value as "relevance" | "newest")
                      }
                    >
                      <option value="newest">Latest First</option>
                      <option value="relevance">Relevance</option>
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
          {status === "loading" ? (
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
          ) : status === "error" || status === "rate_limited" ? (
            <MotionBox
              key={`explore-${status}`}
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
                <JawaMascot
                  mood={status === "rate_limited" ? "rate_limited" : "error"}
                  size={128}
                />
              </Box>
              <Heading
                as="h3"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize="xl"
                mb={1.5}
              >
                {status === "rate_limited"
                  ? "Uttini! The Sandcrawler needs a breather."
                  : "Something jammed in the Sandcrawler."}
              </Heading>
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
                isDisabled={cooldownSeconds > 0}
                onClick={() =>
                  mode === "vibe"
                    ? runVibeSearch(searchText, false)
                    : setRetryTick((prev) => prev + 1)
                }
              >
                {cooldownSeconds > 0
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

                {status === "idle" ? (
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
                      <JawaMascot mood="idle" size={142} />
                    </Box>
                    <Heading
                      as="h3"
                      fontFamily={EDITORIAL_TOKENS.fonts.display}
                      fontSize="xl"
                      mb={1.5}
                    >
                      Ready to scavenge the shelves
                    </Heading>
                    <Text
                      fontSize="sm"
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      maxW="420px"
                    >
                      Describe a reading mood above or pick one of the starter
                      prompts to ask Jawa.
                    </Text>
                  </Flex>
                ) : status === "empty" ? (
                  (() => {
                    const activeFilters: string[] = [];
                    if (mode === "catalog") {
                      if (langRestrict !== "all") {
                        const langLabels: Record<string, string> = {
                          en: "English",
                          fr: "French",
                          es: "Spanish",
                          de: "German",
                          ja: "Japanese",
                        };
                        activeFilters.push(
                          langLabels[langRestrict] || langRestrict.toUpperCase()
                        );
                      }
                      if (orderBy === "newest") activeFilters.push("Latest First");
                      if (freeOnly) activeFilters.push("Free eBooks Only");
                      if (subject) {
                        activeFilters.push(
                          CATEGORY_OPTIONS.find(
                            (c) => c.value.toLowerCase() === subject.toLowerCase()
                          )?.label || subject
                        );
                      }
                    }
                    const hasBroadenFilters = activeFilters.length > 0;
                    const emptyDescription = hasBroadenFilters
                      ? `No matches found with ${activeFilters.join(" · ")}. Try Relevance or broaden your filters.`
                      : "Try another title, author, or mood.";

                    return (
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
                          <JawaMascot mood="empty" size={142} />
                        </Box>
                        <Heading
                          as="h3"
                          fontFamily={EDITORIAL_TOKENS.fonts.display}
                          fontSize="xl"
                          mb={1.5}
                        >
                          {hasBroadenFilters
                            ? "No matches for these filters"
                            : "No luck in the dunes!"}
                        </Heading>
                        <Text
                          fontSize="sm"
                          color={EDITORIAL_TOKENS.colors.inkMuted}
                          maxW="440px"
                          mb={hasBroadenFilters ? 4 : 0}
                        >
                          {emptyDescription}
                        </Text>
                        {hasBroadenFilters && (
                          <Button
                            size="sm"
                            variant="editorial"
                            onClick={() => {
                              setOrderBy("relevance");
                              setLangRestrict("all");
                              setFreeOnly(false);
                              setSubject("");
                            }}
                          >
                            Broaden search
                          </Button>
                        )}
                      </Flex>
                    );
                  })()
                ) : (
                  <Stack spacing={6}>
                    <BlindDateCard books={books} />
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
                  </Stack>
                )}
              </Stack>
            </MotionBox>
          )}
        </AnimatePresence>

        {/* Crawl-Friendly Genre Guides Bar */}
        <Box
          as="nav"
          aria-label="Genre landing pages"
          pt={6}
          borderTop="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
        >
          <Text
            fontSize="xs"
            fontWeight={600}
            color={EDITORIAL_TOKENS.colors.inkMuted}
            textTransform="uppercase"
            letterSpacing="0.06em"
            mb={2.5}
          >
            Browse Genre Guides
          </Text>
          <Flex wrap="wrap" columnGap={5} rowGap={2}>
            {GENRES.map((genre) => (
              <Text
                key={genre.slug}
                as={NextLink}
                href={`/genres/${genre.slug}`}
                fontSize="sm"
                fontWeight={500}
                color={EDITORIAL_TOKENS.colors.inkMuted}
                _hover={{
                  color: EDITORIAL_TOKENS.colors.accent,
                  textDecoration: "underline",
                }}
                textUnderlineOffset="3px"
              >
                {genre.label}
              </Text>
            ))}
          </Flex>
        </Box>
      </Stack>
    </>
  );
}
