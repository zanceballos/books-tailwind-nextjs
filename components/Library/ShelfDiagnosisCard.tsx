import React, { useEffect, useMemo, useState } from "react";
import NextLink from "next/link";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  Stack,
  Text,
} from "@chakra-ui/react";
import { FiArrowRight, FiZap } from "react-icons/fi";
import { useAuth } from "../../service/AuthService";
import { useReaderStore } from "../../hooks/useReaderStore";
import {
  fetchActivityDays,
  getLocalActivityDays,
  type ActivityDayDoc,
} from "../../lib/activityTracker";
import { buildWrappedDeck } from "../../lib/wrappedBuilder";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { MiniWrappedFan } from "../Wrapped/MiniWrappedFan";

/**
 * Compact deterministic **Shelf Diagnosis** banner for Bookshelves / Library
 * (`MyLibraryView` & `/favourites`), mirroring the 3-card fanned mini-deck preview.
 */
export function ShelfDiagnosisCard() {
  const { currentUser, authLoading } = useAuth();
  const { data } = useReaderStore();
  const [mounted, setMounted] = useState(false);
  const [activityDays, setActivityDays] = useState<ActivityDayDoc[]>([]);

  useEffect(() => {
    setMounted(true);
    setActivityDays(getLocalActivityDays());
  }, []);

  const deck = useMemo(
    () => buildWrappedDeck("week", data, activityDays),
    [data, activityDays]
  );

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

  if (!mounted || authLoading || !currentUser) return null;

  const activeCount = deck.totals.readingCount + deck.totals.finishedCount;
  const peakLabel =
    deck.peakHour !== null ? deck.hourStrip[deck.peakHour]?.label : "Flexible";
  const topGenre = deck.topGenres[0]?.genre ?? "Mixed";

  return (
    <Box
      position="relative"
      overflow="hidden"
      bg="linear-gradient(115deg, #FAF3F7 0%, #F3E9F0 65%, #F6ECE6 100%)"
      sx={{
        ".dark &": {
          bg: "linear-gradient(115deg, #211825 0%, #2B1F30 65%, #251B26 100%)",
        },
      }}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.borderStrong}
      borderRadius="16px"
      px={{ base: 4, md: 5 }}
      py={{ base: 4, md: 3.5 }}
    >
      {/* Left plum-to-apricot spine accent */}
      <Box
        pointerEvents="none"
        position="absolute"
        top={0}
        left={0}
        bottom={0}
        w="4px"
        bg="linear-gradient(180deg, #6D3B63 0%, #D4956A 100%)"
      />

      <Flex
        direction={{ base: "column", lg: "row" }}
        align={{ base: "flex-start", lg: "center" }}
        justify="space-between"
        gap={4}
        pl={1}
      >
        <Stack spacing={1.5} minW={0} flex={1}>
          <HStack spacing={2} flexWrap="wrap">
            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.mono}
              fontSize="10px"
              fontWeight={700}
              letterSpacing="0.09em"
              textTransform="uppercase"
              color={EDITORIAL_TOKENS.colors.accent}
            >
              Shelf Diagnosis
            </Text>
            <Badge variant="editorial" fontSize="10px">
              {deck.readingTexture}
            </Badge>
            {deck.stalledCount > 0 && (
              <Badge variant="editorialOchre" fontSize="10px">
                {deck.stalledCount} resting
              </Badge>
            )}
          </HStack>

          <HStack
            spacing={{ base: 2, sm: 4 }}
            flexWrap="wrap"
            fontSize="xs"
            color={EDITORIAL_TOKENS.colors.inkMuted}
          >
            <Text>
              <Text as="span" fontWeight={600} color={EDITORIAL_TOKENS.colors.ink}>
                {activeCount}:{deck.totals.wantCount}
              </Text>{" "}
              read vs. queued
            </Text>
            <Text>
              Top:{" "}
              <Text as="span" fontWeight={600} color={EDITORIAL_TOKENS.colors.ink}>
                {topGenre}
              </Text>
            </Text>
            <Text>
              Peak:{" "}
              <Text as="span" fontWeight={600} color={EDITORIAL_TOKENS.colors.ink}>
                {peakLabel}
              </Text>
            </Text>
          </HStack>

          <HStack spacing={2} pt={1} flexWrap="wrap">
            <Button
              as={NextLink}
              href="/wrapped?period=week&tone=roast"
              size="sm"
              minH={{ base: "40px", sm: "32px" }}
              flex={{ base: "1 1 auto", sm: "0 0 auto" }}
              borderRadius="full"
              variant="editorialOutline"
              leftIcon={<Icon as={FiZap} boxSize={3.5} color={EDITORIAL_TOKENS.colors.apricotInk} />}
              _focusVisible={{
                outline: "none",
                boxShadow: "0 0 0 3px var(--editorial-focus-ring)",
              }}
            >
              Roast my shelf
            </Button>
            <Button
              as={NextLink}
              href="/wrapped?period=week"
              size="sm"
              minH={{ base: "40px", sm: "32px" }}
              flex={{ base: "1 1 auto", sm: "0 0 auto" }}
              borderRadius="full"
              variant="editorialSoft"
              rightIcon={<Icon as={FiArrowRight} boxSize={3.5} />}
              _focusVisible={{
                outline: "none",
                boxShadow: "0 0 0 3px var(--editorial-focus-ring)",
              }}
            >
              View full Wrapped
            </Button>
          </HStack>
        </Stack>

        {/* Mirrored miniature fanned preview deck */}
        <Flex
          w={{ base: "100%", lg: "auto" }}
          justify={{ base: "center", lg: "flex-end" }}
          flexShrink={0}
        >
          <MiniWrappedFan deck={deck} compact />
        </Flex>
      </Flex>
    </Box>
  );
}

export default ShelfDiagnosisCard;
