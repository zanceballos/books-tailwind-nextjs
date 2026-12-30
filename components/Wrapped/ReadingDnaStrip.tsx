import React, { useEffect, useMemo, useState } from "react";
import NextLink from "next/link";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  Input,
  Stack,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { FiPlus, FiX } from "react-icons/fi";
import { useReaderStore } from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";

const CROSS_MEDIA_KEY = "jawashelf:cross_media_seeds:v1";

/**
 * Computes a deterministic 3-word Reading DNA from `useReaderStore` (zero LLM calls),
 * paired with user-entered cross-media seed chips (movies/games/songs) linking
 * straight to `/explore?mode=vibe&q=...`.
 */
export function ReadingDnaStrip({ compact = false }: { compact?: boolean }) {
  const { data, streaks, shelfCounts } = useReaderStore();
  const [seeds, setSeeds] = useState<string[]>([]);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CROSS_MEDIA_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          setSeeds(
            parsed
              .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
              .slice(0, 6)
          );
        }
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  const persistSeeds = (next: string[]) => {
    const clean = next.slice(0, 6);
    setSeeds(clean);
    try {
      window.localStorage.setItem(CROSS_MEDIA_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage failures
    }
  };

  const dnaWords = useMemo(() => {
    const catCounts = new Map<string, number>();
    for (const entry of Object.values(data.shelves ?? {})) {
      for (const c of entry.book.categories?.slice(0, 2) ?? []) {
        const clean = c.split(/[/,&]/)[0]?.trim();
        if (clean) catCounts.set(clean, (catCounts.get(clean) ?? 0) + 1);
      }
    }
    const topGenre =
      Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || "Eclectic";

    const paceWord =
      streaks.currentDayStreak >= 5
        ? "Relentless"
        : streaks.currentDayStreak >= 2
        ? "Steady"
        : "Unhurried";

    const shelfWord =
      shelfCounts["want-to-read"] > shelfCounts.finished + 2
        ? "Collector"
        : shelfCounts.finished >= 3
        ? "Finisher"
        : "Explorer";

    return [paceWord, topGenre, shelfWord];
  }, [data.shelves, streaks.currentDayStreak, shelfCounts]);

  const handleAddSeed = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim().replace(/[<>]/g, "").slice(0, 32);
    if (!cleaned || seeds.includes(cleaned)) return;
    persistSeeds([...seeds, cleaned]);
    setDraft("");
  };

  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="16px"
      p={compact ? 3.5 : 4}
    >
      <Stack spacing={3}>
        <Flex
          direction={{ base: "column", sm: "row" }}
          align={{ base: "flex-start", sm: "center" }}
          justify="space-between"
          gap={2}
        >
          <Box>
            <Text
              fontSize="10px"
              fontWeight={700}
              letterSpacing="0.08em"
              textTransform="uppercase"
              color={EDITORIAL_TOKENS.colors.accent}
            >
              Reading DNA
            </Text>
            <HStack spacing={2} mt={1} flexWrap="wrap">
              {dnaWords.map((word) => (
                <Badge
                  key={word}
                  as={NextLink}
                  href={`/explore?q=${encodeURIComponent(word)}`}
                  variant="editorialAccent"
                  fontSize={compact ? "11px" : "xs"}
                  px={2.5}
                  py={0.5}
                  cursor="pointer"
                  _hover={{ opacity: 0.85 }}
                >
                  {word}
                </Badge>
              ))}
            </HStack>
          </Box>
        </Flex>

        {/* Cross-media mood seeds */}
        <Box>
          <Text fontSize="11px" color={EDITORIAL_TOKENS.colors.inkMuted} mb={1.5}>
            Cross-media vibes (movies, games, songs) — click any chip to discover books:
          </Text>
          <Wrap spacing={1.5} mb={2}>
            {(seeds.length > 0 ? seeds : ["Interstellar", "Hollow Knight"]).map((seed) => (
              <WrapItem key={seed}>
                <Flex
                  align="center"
                  borderRadius="full"
                  bg={EDITORIAL_TOKENS.colors.surface}
                  border="1px solid"
                  borderColor={EDITORIAL_TOKENS.colors.border}
                  pl={2.5}
                  pr={seeds.includes(seed) ? 1.5 : 2.5}
                  py={0.5}
                  gap={1}
                >
                  <Text
                    as={NextLink}
                    href={`/explore?mode=vibe&q=${encodeURIComponent(`Books that feel like ${seed}`)}`}
                    fontSize="11px"
                    fontWeight={600}
                    color={EDITORIAL_TOKENS.colors.ink}
                    _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
                  >
                    {seed}
                  </Text>
                  {seeds.includes(seed) && (
                    <Box
                      as="button"
                      type="button"
                      aria-label={`Remove ${seed}`}
                      onClick={() => persistSeeds(seeds.filter((s) => s !== seed))}
                      color={EDITORIAL_TOKENS.colors.inkSubtle}
                      _hover={{ color: EDITORIAL_TOKENS.colors.ink }}
                      display="inline-flex"
                    >
                      <Icon as={FiX} boxSize={3} />
                    </Box>
                  )}
                </Flex>
              </WrapItem>
            ))}
          </Wrap>

          {!compact && (
            <Flex
              as="form"
              onSubmit={handleAddSeed}
              gap={2}
              maxW="340px"
              flexWrap={{ base: "wrap", sm: "nowrap" }}
            >
              <Input
                size={{ base: "sm", sm: "xs" }}
                borderRadius="full"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Add a movie, game, or album..."
                maxLength={32}
                flex={1}
                minW="180px"
              />
              <Button
                type="submit"
                size={{ base: "sm", sm: "xs" }}
                borderRadius="full"
                variant="editorialOutline"
                leftIcon={<Icon as={FiPlus} boxSize={3} />}
                isDisabled={!draft.trim() || seeds.length >= 6}
                flexShrink={0}
              >
                Add
              </Button>
            </Flex>
          )}
        </Box>
      </Stack>
    </Box>
  );
}

export default ReadingDnaStrip;
