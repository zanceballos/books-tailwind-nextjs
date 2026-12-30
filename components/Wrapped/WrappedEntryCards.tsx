import React, { useEffect, useMemo, useState } from "react";
import NextLink from "next/link";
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
} from "@chakra-ui/react";
import { FiArrowRight, FiClock, FiLayers, FiZap } from "react-icons/fi";
import { useAuth } from "../../service/AuthService";
import { useReaderStore, type ShelfBookEntry } from "../../hooks/useReaderStore";
import {
  fetchActivityDays,
  getLocalActivityDays,
  type ActivityDayDoc,
} from "../../lib/activityTracker";
import {
  buildShelfDiagnosis,
  buildWrappedDeck,
  getAvailablePeriodWindows,
  type WrappedPeriod,
  type WrappedTone,
} from "../../lib/wrappedBuilder";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { JawaMascot } from "../mascots/JawaMascot";

/**
 * Compact Home Wrapped entry strip.
 * Strictly renders ONLY when `deck.meetsHomeThreshold` is true.
 */
export function HomeWrappedBanner() {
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
    if (!currentUser?.uid) return;
    let active = true;
    fetchActivityDays(currentUser.uid, deck.window.startKey, deck.window.endKey)
      .then((days) => {
        if (active) setActivityDays(days);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentUser?.uid, deck.window.startKey, deck.window.endKey]);

  if (!mounted || authLoading || !currentUser || !deck.meetsHomeThreshold) return null;

  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.aubergine}
      color="#F7F1F6"
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.aubergineBorder}
      borderRadius="18px"
      px={{ base: 4, md: 6 }}
      py={{ base: 4, md: 5 }}
      boxShadow={EDITORIAL_TOKENS.shadows.card}
    >
      <Flex
        direction={{ base: "column", md: "row" }}
        align={{ base: "flex-start", md: "center" }}
        justify="space-between"
        gap={4}
      >
        <HStack spacing={4} align="center">
          <Box
            p={1.5}
            borderRadius="14px"
            bg="rgba(185, 122, 173, 0.16)"
            border="1px solid rgba(224, 166, 121, 0.3)"
            flexShrink={0}
          >
            <JawaMascot mood="excited" size={48} showBadge={false} />
          </Box>
          <Box>
            <HStack spacing={2} mb={1} flexWrap="wrap">
              <Badge
                bg="#E0A679"
                color="#211A23"
                borderRadius="full"
                px={2}
                py={0.5}
                fontSize="10px"
                fontWeight={700}
                textTransform="none"
              >
                {deck.tierLabel}
              </Badge>
              <Text fontSize="11px" color="#C4B4C9" fontWeight={600}>
                Weekly Review · {deck.window.shortLabel}
              </Text>
            </HStack>
            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize={{ base: "lg", md: "xl" }}
              fontWeight={600}
              lineHeight="1.2"
              color="#FAF6F2"
            >
              {deck.totals.pagesLogged > 0
                ? `${deck.totals.pagesLogged.toLocaleString()} pages in motion`
                : `${deck.totals.totalEvents || deck.totals.libraryBooks} reading moments logged`}
            </Text>
            <Text fontSize="xs" color="#C4B4C9" mt={0.5}>
              {deck.commentaryByKey.cover.nice}
            </Text>
          </Box>
        </HStack>

        <HStack spacing={3} align="center" flexShrink={0}>
          {/* Mini 7-day dot strip */}
          <HStack spacing={1.5} display={{ base: "none", sm: "flex" }}>
            {deck.dayStrip.map((cell) => (
              <Box
                key={cell.dateKey}
                w="10px"
                h="10px"
                borderRadius="3px"
                bg={
                  cell.isPeak
                    ? "#E0A679"
                    : cell.level > 0
                    ? "#B97AAD"
                    : "rgba(247, 241, 246, 0.16)"
                }
                title={`${cell.label}: score ${cell.score}`}
              />
            ))}
          </HStack>
          <Button
            as={NextLink}
            href="/wrapped"
            size="sm"
            borderRadius="full"
            bg="#FAF6F2"
            color="#211A23"
            _hover={{ bg: "#F2E6EF" }}
            rightIcon={<Icon as={FiArrowRight} boxSize={3.5} />}
            px={4}
          >
            Open Wrapped
          </Button>
        </HStack>
      </Flex>
    </Box>
  );
}

/**
 * Period switcher + archived vault used on Account page and AccountModal.
 */
export function AccountWrappedVault({ compact = false }: { compact?: boolean }) {
  const [period, setPeriod] = useState<WrappedPeriod>("week");
  const windows = useMemo(() => getAvailablePeriodWindows(period), [period]);
  const visible = compact ? windows.slice(0, 3) : windows;

  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="16px"
      p={compact ? 4 : 5}
    >
      <Flex
        direction={{ base: "column", sm: "row" }}
        align={{ base: "flex-start", sm: "center" }}
        justify="space-between"
        gap={3}
        mb={4}
      >
        <Box>
          <HStack spacing={2} mb={0.5}>
            <Icon as={FiLayers} color={EDITORIAL_TOKENS.colors.accent} boxSize={4} />
            <Heading as="h2" fontFamily={EDITORIAL_TOKENS.fonts.display} fontSize={compact ? "md" : "lg"}>
              Wrapped Vault
            </Heading>
          </HStack>
          <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
            Switch periods or reopen closed reading reviews anytime.
          </Text>
        </Box>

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
              onClick={() => setPeriod(opt)}
              px={2.5}
            >
              {opt}
            </Button>
          ))}
        </HStack>
      </Flex>

      <SimpleGrid columns={{ base: 1, sm: compact ? 1 : 2, md: compact ? 3 : 3 }} spacing={2.5}>
        {visible.map((w) => (
          <Flex
            key={w.periodKey}
            as={NextLink}
            href={`/wrapped?period=${w.period}&key=${encodeURIComponent(w.periodKey)}`}
            direction="column"
            justify="space-between"
            p={3}
            borderRadius="12px"
            bg={w.isClosed ? EDITORIAL_TOKENS.colors.surface : EDITORIAL_TOKENS.colors.accentSoft}
            border="1px solid"
            borderColor={
              w.isClosed
                ? EDITORIAL_TOKENS.colors.border
                : EDITORIAL_TOKENS.colors.borderStrong
            }
            transition="all 0.15s ease"
            _hover={{
              borderColor: EDITORIAL_TOKENS.colors.accent,
              transform: "translateY(-1px)",
            }}
          >
            <Flex justify="space-between" align="center" mb={1.5}>
              <Badge
                fontSize="9px"
                textTransform="none"
                borderRadius="full"
                px={2}
                variant={w.isClosed ? "editorial" : "editorialOchre"}
              >
                {w.isClosed ? "Closed" : "Active"}
              </Badge>
              <Icon as={FiArrowRight} boxSize={3} color={EDITORIAL_TOKENS.colors.inkMuted} />
            </Flex>
            <Text fontSize="xs" fontWeight={700} color={EDITORIAL_TOKENS.colors.ink}>
              {w.shortLabel}
            </Text>
            <Text fontSize="10px" color={EDITORIAL_TOKENS.colors.inkMuted} mt={0.5} noOfLines={1}>
              {w.label}
            </Text>
          </Flex>
        ))}
      </SimpleGrid>
    </Box>
  );
}

/**
 * Compact shelf-scoped diagnosis card for Bookshelves / MyLibraryView.
 */
export function ShelfDiagnosisCard({
  shelfName,
  entries,
}: {
  shelfName: string;
  entries: ShelfBookEntry[];
}) {
  const { currentUser } = useAuth();
  const [tone, setTone] = useState<WrappedTone>("nice");
  const diagnosis = useMemo(
    () => buildShelfDiagnosis(shelfName, entries),
    [shelfName, entries]
  );

  if (!currentUser || entries.length === 0) return null;

  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.surface}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="14px"
      p={4}
    >
      <Flex
        direction={{ base: "column", md: "row" }}
        align={{ base: "flex-start", md: "center" }}
        justify="space-between"
        gap={3}
      >
        <Stack spacing={1} flex={1} minW={0}>
          <HStack spacing={2} flexWrap="wrap">
            <Icon as={FiZap} color={EDITORIAL_TOKENS.colors.accent} boxSize={3.5} />
            <Text
              fontSize="11px"
              fontWeight={700}
              letterSpacing="0.04em"
              textTransform="uppercase"
              color={EDITORIAL_TOKENS.colors.accent}
            >
              {shelfName} Diagnosis
            </Text>
            <Badge variant="editorialOchre" fontSize="10px">
              {diagnosis.badge}
            </Badge>
            {diagnosis.stalledCount > 0 && (
              <HStack spacing={1} fontSize="10px" color={EDITORIAL_TOKENS.colors.inkMuted}>
                <Icon as={FiClock} boxSize={3} />
                <Text>{diagnosis.stalledCount} stalled</Text>
              </HStack>
            )}
          </HStack>
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize="md"
            fontWeight={600}
            color={EDITORIAL_TOKENS.colors.ink}
          >
            {diagnosis.verdictTitle[tone]}
          </Text>
          <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
            {diagnosis.verdictLine[tone]}
          </Text>
        </Stack>

        <HStack spacing={2} flexShrink={0}>
          <HStack
            spacing={0.5}
            p="2px"
            borderRadius="full"
            bg={EDITORIAL_TOKENS.colors.surfaceElevated}
            border="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
          >
            <Button
              size="xs"
              borderRadius="full"
              variant={tone === "nice" ? "editorial" : "ghost"}
              onClick={() => setTone("nice")}
              px={2.5}
            >
              Nice
            </Button>
            <Button
              size="xs"
              borderRadius="full"
              variant={tone === "roast" ? "editorial" : "ghost"}
              onClick={() => setTone("roast")}
              px={2.5}
            >
              Roast
            </Button>
          </HStack>
          <Button
            as={NextLink}
            href="/wrapped"
            size="xs"
            variant="editorialOutline"
            rightIcon={<Icon as={FiArrowRight} boxSize={3} />}
          >
            Full Deck
          </Button>
        </HStack>
      </Flex>
    </Box>
  );
}
