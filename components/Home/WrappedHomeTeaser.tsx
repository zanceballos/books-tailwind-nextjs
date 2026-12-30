import React, { useEffect, useMemo, useState } from "react";
import NextLink from "next/link";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  IconButton,
  Text,
} from "@chakra-ui/react";
import { FiArrowRight, FiX } from "react-icons/fi";
import { useAuth } from "../../service/AuthService";
import { useReaderStore } from "../../hooks/useReaderStore";
import {
  fetchActivityDays,
  getLocalActivityDays,
  type ActivityDayDoc,
} from "../../lib/activityTracker";
import { buildWrappedDeck } from "../../lib/wrappedBuilder";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { JawaMascot } from "../mascots/JawaMascot";
import { MiniWrappedFan } from "../Wrapped/MiniWrappedFan";

/**
 * Editorial Ex-Libris Weekly Strip for `/` (Home page) showcasing a miniature
 * 3-card fanned Wrapped preview (Dust Jacket, Spine Stack, Margin Ruler).
 * Zero LLM calls; dismissible per week (`sessionStorage` keyed to `weekKey`).
 */
export function WrappedHomeTeaser() {
  const { currentUser, authLoading } = useAuth();
  const { data } = useReaderStore();

  const [mounted, setMounted] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [activityDays, setActivityDays] = useState<ActivityDayDoc[]>([]);

  useEffect(() => {
    setMounted(true);
    setActivityDays(getLocalActivityDays());
  }, []);

  const deck = useMemo(
    () => buildWrappedDeck("week", data, activityDays),
    [data, activityDays]
  );

  const dismissKey = `jawashelf:wrapped-teaser:dismissed:${deck.window.periodKey}`;

  useEffect(() => {
    if (!mounted) return;
    try {
      setDismissed(window.sessionStorage.getItem(dismissKey) === "true");
    } catch {
      setDismissed(false);
    }
  }, [mounted, dismissKey]);

  useEffect(() => {
    if (!mounted || !currentUser?.uid) return;
    let active = true;
    fetchActivityDays(currentUser.uid, deck.window.startKey, deck.window.endKey)
      .then((days) => {
        if (active) setActivityDays(days);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mounted, currentUser?.uid, deck.window.startKey, deck.window.endKey]);

  if (!mounted || authLoading || !currentUser || dismissed) return null;

  const hasActivity =
    deck.totals.totalEvents > 0 ||
    deck.totals.pagesLogged > 0 ||
    deck.totals.completedDays > 0 ||
    deck.totals.libraryBooks > 0;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(dismissKey, "true");
    } catch {
      // Ignore storage failures
    }
  };

  return (
    <Box
      position="relative"
      overflow="hidden"
      bg="linear-gradient(115deg, #FAF3F7 0%, #F2E6EF 62%, #F6ECE6 100%)"
      sx={{
        ".dark &": {
          bg: "linear-gradient(115deg, #251B29 0%, #2F2134 62%, #291E2A 100%)",
        },
      }}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.borderStrong}
      borderRadius="16px"
      px={{ base: 4, md: 6 }}
      py={{ base: 4, md: 4.5 }}
      boxShadow={EDITORIAL_TOKENS.shadows.card}
    >
      {/* Subtle inner plum/vellum gradient rule */}
      <Box
        pointerEvents="none"
        position="absolute"
        top={0}
        left={0}
        bottom={0}
        w="4px"
        bg="linear-gradient(180deg, #6D3B63 0%, #D4956A 100%)"
      />

      {/* Dismiss button pinned top-right */}
      <IconButton
        aria-label="Dismiss Ex-Libris strip for this week"
        icon={<Icon as={FiX} boxSize={3.5} />}
        size="xs"
        minW={{ base: "40px", md: "28px" }}
        minH={{ base: "40px", md: "28px" }}
        variant="ghost"
        isRound
        position="absolute"
        top={2}
        right={2}
        zIndex={2}
        color={EDITORIAL_TOKENS.colors.inkSubtle}
        _hover={{
          bg: "rgba(109, 59, 99, 0.12)",
          color: EDITORIAL_TOKENS.colors.ink,
        }}
        onClick={handleDismiss}
      />

      <Flex
        position="relative"
        zIndex={1}
        direction={{ base: "column", md: "row" }}
        align={{ base: "flex-start", md: "center" }}
        justify="space-between"
        gap={{ base: 4, md: 5 }}
        pl={1}
        pr={{ base: 2, md: 8 }}
      >
        {/* Left: Mascot + Eyebrow + Headline */}
        <HStack spacing={3.5} align="center" minW={0} flex={1} pr={{ base: 6, md: 0 }}>
          <Box display={{ base: "none", lg: "block" }} flexShrink={0} lineHeight={0}>
            <JawaMascot
              mood={hasActivity ? "success" : "idle"}
              size={48}
              showBadge={false}
            />
          </Box>

          <Box minW={0}>
            <HStack spacing={2} mb={1} flexWrap="wrap">
              <Text
                fontFamily={EDITORIAL_TOKENS.fonts.mono}
                fontSize="10px"
                fontWeight={700}
                letterSpacing="0.1em"
                textTransform="uppercase"
                color={EDITORIAL_TOKENS.colors.accent}
              >
                Ex-Libris · {deck.window.shortLabel}
              </Text>
              {hasActivity && (
                <Badge variant="editorialAccent" fontSize="10px">
                  {deck.tierLabel}
                </Badge>
              )}
            </HStack>

            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize={{ base: "lg", md: "xl" }}
              fontWeight={600}
              color={EDITORIAL_TOKENS.colors.ink}
              lineHeight="1.2"
            >
              {hasActivity
                ? `Your ${deck.window.shortLabel.split(" · ")[0]} Ex-Libris is ready`
                : "Meet your reading Ex-Libris"}
            </Text>

            <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted} mt={1}>
              {hasActivity
                ? `${deck.totals.pagesLogged.toLocaleString()} pages · ${deck.totals.activeDays}/${deck.window.dayCount} active days · ${deck.readingTexture}`
                : "Tracks your shelves, pace & mood as you explore — zero clutter."}
            </Text>
          </Box>
        </HStack>

        {/* Right (Desktop) / Centered above CTA (Mobile): Fanned Mini Deck + CTA */}
        <Flex
          direction={{ base: "column", sm: "row" }}
          align="center"
          gap={{ base: 3, sm: 5 }}
          w={{ base: "100%", md: "auto" }}
          flexShrink={0}
        >
          <MiniWrappedFan deck={deck} />

          <Button
            as={NextLink}
            href={hasActivity ? "/wrapped?period=week" : "/wrapped"}
            size="sm"
            w={{ base: "100%", sm: "auto" }}
            minH={{ base: "42px", sm: "34px" }}
            borderRadius="full"
            variant={hasActivity ? "editorial" : "editorialOutline"}
            rightIcon={<Icon as={FiArrowRight} boxSize={3.5} />}
            px={4}
            _focusVisible={{
              outline: "none",
              boxShadow: "0 0 0 3px var(--editorial-focus-ring)",
            }}
          >
            {hasActivity ? "Open Wrapped" : "Preview Wrapped"}
          </Button>
        </Flex>
      </Flex>
    </Box>
  );
}

export default WrappedHomeTeaser;
