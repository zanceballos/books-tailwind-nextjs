import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  IconButton,
  Select,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import {
  AnimatePresence,
  motion,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  FiBookOpen,
  FiChevronLeft,
  FiChevronRight,
  FiGrid,
  FiLayers,
  FiZap,
} from "react-icons/fi";
import { auth } from "../../config/firebase";
import { useAuth } from "../../service/AuthService";
import { useReaderStore } from "../../hooks/useReaderStore";
import {
  fetchActivityDays,
  getLocalActivityDays,
  type ActivityDayDoc,
} from "../../lib/activityTracker";
import {
  buildWrappedDeck,
  getAvailablePeriodWindows,
  resolveWindowByKey,
  type WrappedPeriod,
  type WrappedTone,
} from "../../lib/wrappedBuilder";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { useHydratedReducedMotion } from "../motion/MotionPrimitives";
import { SourceTransparencyPill } from "../ui/SourceTransparencyPill";
import { useEditorialToast } from "../ui/ToastProvider";
import { WrappedDeckCard } from "./WrappedDeckCard";
import { WrappedReceiptCard } from "./WrappedReceiptCard";
import { ReadingDnaStrip } from "./ReadingDnaStrip";

const MotionBox = motion(Box);
const MotionDiv = motion.div;

type ViewMode = "deck" | "grid" | "receipt";

interface AiWrappedOverride {
  captions: Record<string, string>;
  receiptTitle?: string;
  receiptDiagnosis?: string;
  cached: boolean;
  deltaGated?: boolean;
  fallback: boolean;
}

export interface WrappedDeckViewProps {
  initialPeriod?: WrappedPeriod;
  initialPeriodKey?: string;
  initialTone?: WrappedTone;
  initialView?: ViewMode;
  initialSlide?: number;
}

export function WrappedDeckView({
  initialPeriod = "week",
  initialPeriodKey,
  initialTone = "nice",
  initialView = "deck",
  initialSlide = 0,
}: WrappedDeckViewProps) {
  const { currentUser } = useAuth();
  const { data } = useReaderStore();
  const toast = useEditorialToast();
  const reducedMotion = useHydratedReducedMotion();

  const [period, setPeriod] = useState<WrappedPeriod>(initialPeriod);
  const [periodKey, setPeriodKey] = useState<string>(initialPeriodKey || "");
  const [tone, setTone] = useState<WrappedTone>(initialTone);
  const [viewMode, setViewMode] = useState<ViewMode>(initialView);
  const [cardIndex, setCardIndex] = useState(initialSlide);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [activityDays, setActivityDays] = useState<ActivityDayDoc[]>([]);
  const [aiOverride, setAiOverride] = useState<AiWrappedOverride | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const controllerRef = useRef<AbortController | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Subtle parallax bookmark accent driven by scroll position
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });
  const bookmarkParallaxY = useTransform(scrollYProgress, [0, 1], [-18, 22]);

  const availableWindows = useMemo(
    () => getAvailablePeriodWindows(period),
    [period]
  );

  const activeWindow = useMemo(
    () => resolveWindowByKey(period, periodKey || null),
    [period, periodKey]
  );

  useEffect(() => {
    setPeriod(initialPeriod);
  }, [initialPeriod]);

  useEffect(() => {
    if (initialPeriodKey) setPeriodKey(initialPeriodKey);
  }, [initialPeriodKey]);

  useEffect(() => {
    let active = true;
    setActivityDays(getLocalActivityDays(activeWindow.startKey, activeWindow.endKey));

    if (currentUser?.uid) {
      fetchActivityDays(currentUser.uid, activeWindow.startKey, activeWindow.endKey)
        .then((days) => {
          if (active) setActivityDays(days);
        })
        .catch(() => {
          // Keep local activity fallback
        });
    }
    return () => {
      active = false;
    };
  }, [currentUser?.uid, activeWindow.startKey, activeWindow.endKey]);

  const deck = useMemo(
    () => buildWrappedDeck(period, data, activityDays, { window: activeWindow }),
    [period, data, activityDays, activeWindow]
  );

  // One-time micro-celebration toast when unlocking a new Wrapped tier
  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `jawashelf:tier:${deck.readerTier}`;
    try {
      const seen = window.localStorage.getItem("jawashelf:tier:last");
      if (seen && seen !== deck.readerTier && window.sessionStorage.getItem(key) !== "1") {
        window.sessionStorage.setItem(key, "1");
        toast({
          title: `Tier unlocked: ${deck.tierLabel}!`,
          description: deck.tierDescription,
          status: "success",
          icon: "jawa",
          duration: 4500,
        });
      }
      window.localStorage.setItem("jawashelf:tier:last", deck.readerTier);
    } catch {
      // Ignore storage errors
    }
  }, [deck.readerTier, deck.tierLabel, deck.tierDescription, toast]);

  useEffect(() => {
    if (typeof initialSlide === "number" && initialSlide >= 0) {
      setCardIndex(initialSlide);
    }
  }, [initialSlide]);

  useEffect(() => {
    if (cardIndex >= deck.cards.length) {
      setCardIndex(0);
    }
  }, [cardIndex, deck.cards.length]);

  const goNext = useCallback(() => {
    setDirection(1);
    setCardIndex((prev) => Math.min(deck.cards.length - 1, prev + 1));
  }, [deck.cards.length]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setCardIndex((prev) => Math.max(0, prev - 1));
  }, []);

  // Zero-token cache probe on period/tone/window change
  useEffect(() => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setAiOverride(null);

    const probeCache = async () => {
      try {
        const res = await fetch("/api/ai/companion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            mode: "wrapped",
            cacheOnly: true,
            wrappedPeriod: deck.window.period,
            wrappedHash: deck.activityHash,
            wrappedTone: tone,
            isClosedPeriod: deck.window.isClosed,
            activityScore: deck.activityScore,
            wrappedStats: {
              tierLabel: deck.tierLabel,
              pagesLogged: deck.totals.pagesLogged,
              activeDays: deck.totals.activeDays,
              searchCount: deck.totals.searchCount,
              previewCount: deck.totals.previewCount,
              stalledCount: deck.stalledCount,
              topGenre: deck.topGenres[0]?.genre ?? "Mixed",
              peakHour: deck.peakHour !== null ? `${deck.peakHour}:00` : "Evening",
              periodLabel: deck.window.label,
            },
          }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          cached?: boolean;
          fallback?: boolean;
          captions?: Record<string, string>;
          receiptTitle?: string;
          receiptDiagnosis?: string;
        };
        if (controller.signal.aborted) return;
        if (json.cached && json.captions) {
          setAiOverride({
            captions: json.captions,
            receiptTitle: json.receiptTitle,
            receiptDiagnosis: json.receiptDiagnosis,
            cached: true,
            fallback: false,
          });
        }
      } catch {
        // Silent — deterministic copy stays active
      }
    };

    void probeCache();
    return () => controller.abort();
  }, [
    deck.window.period,
    deck.window.periodKey,
    deck.window.isClosed,
    deck.window.label,
    deck.activityHash,
    deck.activityScore,
    deck.tierLabel,
    deck.totals.pagesLogged,
    deck.totals.activeDays,
    deck.totals.searchCount,
    deck.totals.previewCount,
    deck.stalledCount,
    deck.topGenres,
    deck.peakHour,
    tone,
  ]);

  const handleRequestAiCaptions = useCallback(async () => {
    if (aiLoading) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setAiLoading(true);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      try {
        const user = auth?.currentUser;
        if (user && typeof user.getIdToken === "function") {
          const token = await user.getIdToken();
          if (token) headers.Authorization = `Bearer ${token}`;
        }
      } catch {
        // Guest can still receive gated response
      }

      const res = await fetch("/api/ai/companion", {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          mode: "wrapped",
          userTriggered: true,
          wrappedPeriod: deck.window.period,
          wrappedHash: deck.activityHash,
          wrappedTone: tone,
          isClosedPeriod: deck.window.isClosed,
          activityScore: deck.activityScore,
          wrappedStats: {
            tierLabel: deck.tierLabel,
            pagesLogged: deck.totals.pagesLogged,
            activeDays: deck.totals.activeDays,
            searchCount: deck.totals.searchCount,
            previewCount: deck.totals.previewCount,
            stalledCount: deck.stalledCount,
            topGenre: deck.topGenres[0]?.genre ?? "Mixed",
            peakHour: deck.peakHour !== null ? `${deck.peakHour}:00` : "Evening",
            periodLabel: deck.window.label,
          },
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        cached?: boolean;
        deltaGated?: boolean;
        fallback?: boolean;
        captions?: Record<string, string>;
        receiptTitle?: string;
        receiptDiagnosis?: string;
        message?: string;
      };

      if (controller.signal.aborted) return;

      if (json.captions) {
        setAiOverride({
          captions: json.captions,
          receiptTitle: json.receiptTitle,
          receiptDiagnosis: json.receiptDiagnosis,
          cached: Boolean(json.cached),
          deltaGated: Boolean(json.deltaGated),
          fallback: Boolean(json.fallback),
        });
        toast({
          title: json.cached
            ? deck.window.isClosed
              ? "Loaded archived AI edition"
              : json.deltaGated
              ? "Using fresh cached captions"
              : "Loaded cached AI captions"
            : json.fallback
            ? "Using built-in marginalia"
            : "Jawa AI marginalia ready",
          description: json.message,
          status: json.fallback ? "info" : "success",
          duration: 2800,
        });
      }
    } catch {
      if (!controller.signal.aborted) {
        toast({
          title: "AI captions unavailable",
          description: "Keeping your built-in marginalia active.",
          status: "warning",
          duration: 2600,
        });
      }
    } finally {
      if (!controller.signal.aborted) setAiLoading(false);
    }
  }, [aiLoading, deck, tone, toast]);

  // Keyboard navigation in Story mode
  useEffect(() => {
    if (viewMode !== "deck") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewMode, goNext, goPrev]);

  const currentCard = deck.cards[cardIndex] ?? deck.cards[0];

  const handlePeriodChange = (next: WrappedPeriod) => {
    setPeriod(next);
    setPeriodKey("");
    setCardIndex(0);
  };

  return (
    <Stack spacing={7} ref={stageRef}>
      {/* Header & Controls */}
      <Flex
        className="wrapped-no-print"
        direction={{ base: "column", lg: "row" }}
        align={{ base: "flex-start", lg: "flex-end" }}
        justify="space-between"
        gap={4}
        pb={5}
        borderBottom="1px solid"
        borderColor={EDITORIAL_TOKENS.colors.border}
      >
        <Box>
          <HStack spacing={2} mb={1.5} flexWrap="wrap">
            <Badge variant="editorialAccent">{deck.tierLabel}</Badge>
            <Badge variant="editorial">{deck.readingTexture}</Badge>
            <Badge variant={deck.window.isClosed ? "editorial" : "editorialOchre"}>
              {deck.window.isClosed ? "Archived Folio" : "Live Window"}
            </Badge>
            {aiOverride ? (
              <SourceTransparencyPill
                source={aiOverride.cached ? "AI summary / cached" : "AI summary"}
              />
            ) : (
              <SourceTransparencyPill source="Your shelf" />
            )}
          </HStack>
          <Heading
            as="h1"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize={{ base: "3xl", md: "4xl" }}
            lineHeight="1.1"
          >
            Reading Wrapped
          </Heading>
          <Text fontSize="sm" color={EDITORIAL_TOKENS.colors.inkMuted} mt={1.5} maxW="540px">
            {deck.window.label} · {deck.rabbitHole.ratio}× rabbit-hole ratio · {deck.genreDrift.label}
          </Text>
        </Box>

        <HStack spacing={2} flexWrap="wrap">
          {/* Period Switcher */}
          <HStack
            spacing={0.5}
            p="3px"
            borderRadius="full"
            bg={EDITORIAL_TOKENS.colors.surface}
            border="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            {(["week", "month", "year"] as WrappedPeriod[]).map((opt) => (
              <Button
                key={opt}
                size="xs"
                borderRadius="full"
                textTransform="capitalize"
                variant={period === opt ? "editorialInk" : "ghost"}
                onClick={() => handlePeriodChange(opt)}
                px={3}
              >
                {opt}
              </Button>
            ))}
          </HStack>

          {/* Past/Active Window Selector */}
          <Select
            size="sm"
            w="auto"
            maxW={{ base: "100%", sm: "180px" }}
            borderRadius="full"
            value={activeWindow.periodKey}
            onChange={(e) => {
              setPeriodKey(e.target.value);
              setCardIndex(0);
            }}
          >
            {availableWindows.map((w) => (
              <option key={w.periodKey} value={w.periodKey}>
                {w.shortLabel} {w.isClosed ? "(Closed)" : "(Live)"}
              </option>
            ))}
          </Select>

          {/* Nice / Roast Toggle */}
          <HStack
            spacing={0.5}
            p="3px"
            borderRadius="full"
            bg={EDITORIAL_TOKENS.colors.surface}
            border="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            <Button
              size="xs"
              borderRadius="full"
              variant={tone === "nice" ? "editorial" : "ghost"}
              onClick={() => setTone("nice")}
              px={3}
            >
              Nice
            </Button>
            <Button
              size="xs"
              borderRadius="full"
              variant={tone === "roast" ? "editorial" : "ghost"}
              onClick={() => setTone("roast")}
              px={3}
            >
              Roast
            </Button>
          </HStack>
        </HStack>
      </Flex>

      {/* Secondary Action Row: Story / All Chapters / Ledger + Optional AI Marginalia */}
      <Flex
        className="wrapped-no-print"
        direction={{ base: "column", sm: "row" }}
        align={{ base: "stretch", sm: "center" }}
        justify="space-between"
        gap={3}
      >
        <HStack spacing={2} flexWrap="wrap">
          {[
            { id: "deck" as ViewMode, label: "Story", icon: FiLayers },
            { id: "grid" as ViewMode, label: "All Chapters", icon: FiGrid },
            { id: "receipt" as ViewMode, label: "Ledger", icon: FiBookOpen },
          ].map((item) => (
            <Button
              key={item.id}
              size="sm"
              minH={{ base: "40px", sm: "32px" }}
              flex={{ base: "1 1 auto", sm: "0 0 auto" }}
              variant={viewMode === item.id ? "editorialSoft" : "editorialOutline"}
              leftIcon={<Icon as={item.icon} boxSize={3.5} />}
              onClick={() => setViewMode(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </HStack>

        <Button
          size="sm"
          minH={{ base: "40px", sm: "32px" }}
          variant="editorialOutline"
          leftIcon={<Icon as={FiZap} boxSize={3.5} />}
          isLoading={aiLoading}
          loadingText="Polishing"
          onClick={handleRequestAiCaptions}
        >
          {aiOverride
            ? aiOverride.cached
              ? deck.window.isClosed
                ? "AI Edition Locked"
                : "Refresh AI Marginalia"
              : "AI Marginalia Active"
            : "Add Jawa AI Marginalia"}
        </Button>
      </Flex>

      {/* Spotify-Style Story Stage */}
      {viewMode === "deck" && currentCard && (
        <Stack spacing={5} align="center" py={{ base: 1, md: 3 }} position="relative">
          {/* Parallax decorative bookmark ribbon */}
          {!reducedMotion && (
            <MotionDiv
              aria-hidden="true"
              style={{
                position: "absolute",
                top: "18px",
                right: "8%",
                y: bookmarkParallaxY,
                pointerEvents: "none",
                zIndex: 0,
              }}
            >
              <Box
                display={{ base: "none", lg: "block" }}
                w="18px"
                h="84px"
                bg="rgba(212, 149, 106, 0.28)"
                clipPath="polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)"
              />
            </MotionDiv>
          )}

          {/* Top Chapter Progress Segments with shared layoutId highlight */}
          <HStack spacing={1.5} w="100%" maxW="400px" position="relative" zIndex={2}>
            {deck.cards.map((c, idx) => {
              const isCurrent = idx === cardIndex;
              const isPassed = idx < cardIndex;
              return (
                <Box
                  key={c.id}
                  as="button"
                  type="button"
                  aria-label={`Jump to chapter ${idx + 1}: ${c.eyebrow}`}
                  flex={1}
                  h="5px"
                  position="relative"
                  borderRadius="full"
                  bg={EDITORIAL_TOKENS.colors.borderStrong}
                  overflow="hidden"
                  opacity={isPassed || isCurrent ? 1 : 0.45}
                  onClick={() => {
                    setDirection(idx >= cardIndex ? 1 : -1);
                    setCardIndex(idx);
                  }}
                >
                  {isPassed && (
                    <Box
                      position="absolute"
                      inset={0}
                      bg={EDITORIAL_TOKENS.colors.accent}
                      opacity={0.55}
                    />
                  )}
                  {isCurrent && (
                    <MotionBox
                      layoutId={reducedMotion ? undefined : "wrapped-active-chapter-segment"}
                      position="absolute"
                      inset={0}
                      bg={EDITORIAL_TOKENS.colors.accent}
                      transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 360, damping: 32 }}
                    />
                  )}
                </Box>
              );
            })}
          </HStack>

          {/* Animated Card + Tap-Left / Tap-Right Zones + Swipe */}
          <Flex align="center" justify="center" gap={{ base: 2, md: 6 }} w="100%" position="relative" zIndex={1}>
            <IconButton
              aria-label="Previous chapter"
              icon={<Icon as={FiChevronLeft} boxSize={5} />}
              isRound
              variant="editorialOutline"
              isDisabled={cardIndex === 0}
              onClick={goPrev}
              display={{ base: "none", sm: "flex" }}
            />

            <Box w="100%" maxW="400px" position="relative">
              {/* Subtle tap-left / tap-right navigation zones */}
              <Box
                as="button"
                type="button"
                aria-label="Tap previous chapter"
                position="absolute"
                top={0}
                left={0}
                bottom={0}
                w="24%"
                zIndex={3}
                bg="transparent"
                cursor={cardIndex > 0 ? "pointer" : "default"}
                onClick={goPrev}
                _focusVisible={{ outline: "none" }}
              />
              <Box
                as="button"
                type="button"
                aria-label="Tap next chapter"
                position="absolute"
                top={0}
                right={0}
                bottom={0}
                w="24%"
                zIndex={3}
                bg="transparent"
                cursor={cardIndex < deck.cards.length - 1 ? "pointer" : "default"}
                onClick={goNext}
                _focusVisible={{ outline: "none" }}
              />

              <AnimatePresence mode="wait" initial={false}>
                <MotionBox
                  key={`${currentCard.id}-${tone}-${deck.window.periodKey}`}
                  drag={reducedMotion ? false : "x"}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.22}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -55) goNext();
                    else if (info.offset.x > 55) goPrev();
                  }}
                  initial={
                    reducedMotion
                      ? false
                      : { opacity: 0, x: direction > 0 ? 28 : -28, scale: 0.98 }
                  }
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={
                    reducedMotion
                      ? undefined
                      : { opacity: 0, x: direction > 0 ? -24 : 24, scale: 0.98 }
                  }
                  transition={{ duration: reducedMotion ? 0 : 0.24, ease: "easeOut" }}
                >
                  <WrappedDeckCard
                    card={currentCard}
                    deck={deck}
                    tone={tone}
                    aiCaption={aiOverride?.captions?.[currentCard.commentaryKey]}
                    aiReceiptTitle={aiOverride?.receiptTitle}
                    aiReceiptDiagnosis={aiOverride?.receiptDiagnosis}
                  />
                </MotionBox>
              </AnimatePresence>
            </Box>

            <IconButton
              aria-label="Next chapter"
              icon={<Icon as={FiChevronRight} boxSize={5} />}
              isRound
              variant="editorialOutline"
              isDisabled={cardIndex >= deck.cards.length - 1}
              onClick={goNext}
              display={{ base: "none", sm: "flex" }}
            />
          </Flex>

          {/* Bottom Story Navigation */}
          <HStack spacing={4}>
            <Button
              size="sm"
              minH={{ base: "40px", sm: "32px" }}
              variant="editorialOutline"
              leftIcon={<Icon as={FiChevronLeft} />}
              isDisabled={cardIndex === 0}
              onClick={goPrev}
            >
              Prev
            </Button>
            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.mono}
              fontSize="xs"
              color={EDITORIAL_TOKENS.colors.inkMuted}
            >
              Ch. {cardIndex + 1} / {deck.cards.length}
            </Text>
            <Button
              size="sm"
              minH={{ base: "40px", sm: "32px" }}
              variant="editorial"
              rightIcon={<Icon as={FiChevronRight} />}
              isDisabled={cardIndex >= deck.cards.length - 1}
              onClick={goNext}
            >
              Next
            </Button>
          </HStack>
        </Stack>
      )}

      {/* All Chapters Gallery */}
      {viewMode === "grid" && (
        <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} spacing={6}>
          {deck.cards.map((card) => (
            <Box key={card.id}>
              <WrappedDeckCard
                card={card}
                deck={deck}
                tone={tone}
                aiCaption={aiOverride?.captions?.[card.commentaryKey]}
                aiReceiptTitle={aiOverride?.receiptTitle}
                aiReceiptDiagnosis={aiOverride?.receiptDiagnosis}
                compact
              />
              <Flex
                justify="space-between"
                align="center"
                w="100%"
                maxW="330px"
                mx="auto"
                mt={2.5}
                px={1.5}
              >
                <Text fontSize="xs" fontWeight={700} color={EDITORIAL_TOKENS.colors.ink}>
                  {card.eyebrow}
                </Text>
                <Badge
                  fontSize="9px"
                  textTransform="none"
                  borderRadius="full"
                  px={2}
                  py={0.5}
                  variant={tone === "roast" ? "editorialOchre" : "editorialAccent"}
                >
                  {tone === "roast" ? "Roast" : "Nice"}
                </Badge>
              </Flex>
            </Box>
          ))}
        </SimpleGrid>
      )}

      {/* Full Ex-Libris Borrow Ledger View */}
      {viewMode === "receipt" && (
        <Stack spacing={6} py={{ base: 2, md: 4 }} align="center">
          <WrappedReceiptCard
            deck={deck}
            tone={tone}
            overrideTitle={aiOverride?.receiptTitle}
            overrideNote={aiOverride?.receiptDiagnosis}
            showActions
            tilt
          />
          <Box w="100%" maxW="560px" className="wrapped-no-print">
            <ReadingDnaStrip compact />
          </Box>
        </Stack>
      )}
    </Stack>
  );
}

export default WrappedDeckView;
