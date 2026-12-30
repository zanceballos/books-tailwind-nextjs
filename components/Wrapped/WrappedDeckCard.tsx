import React, { useState } from "react";
import NextLink from "next/link";
import {
  Badge,
  Box,
  Flex,
  Grid,
  HStack,
  Stack,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { motion } from "framer-motion";
import type {
  WrappedCard,
  WrappedCardPalette,
  WrappedDeck,
  WrappedTone,
} from "../../lib/wrappedBuilder";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { JawaMascot } from "../mascots/JawaMascot";
import { useHydratedReducedMotion } from "../motion/MotionPrimitives";
import { ExLibrisCard } from "./WrappedReceiptCard";

const MotionBox = motion(Box);

export interface WrappedDeckCardProps {
  card: WrappedCard;
  deck: WrappedDeck;
  tone: WrappedTone;
  aiCaption?: string;
  aiReceiptTitle?: string;
  aiReceiptDiagnosis?: string;
  compact?: boolean;
}

interface PaletteStyle {
  bg: string;
  fg: string;
  muted: string;
  border: string;
  accent: string;
  barTrack: string;
  barFill: string;
  rule: string;
}

const PALETTES: Record<WrappedCardPalette, PaletteStyle> = {
  aubergine: {
    bg: "#231927",
    fg: "#F7F1F6",
    muted: "#C4B4C9",
    border: "#3F2F46",
    accent: "#E0A679",
    barTrack: "rgba(247, 241, 246, 0.14)",
    barFill: "#B97AAD",
    rule: "#E0A679",
  },
  fig: {
    bg: "#F2E6EF",
    fg: "#211A23",
    muted: "#624C60",
    border: "#DEC6D8",
    accent: "#6D3B63",
    barTrack: "rgba(109, 59, 99, 0.14)",
    barFill: "#6D3B63",
    rule: "#6D3B63",
  },
  apricot: {
    bg: "#FAF0EA",
    fg: "#241918",
    muted: "#70534A",
    border: "#E8D0C2",
    accent: "#8F5630",
    barTrack: "rgba(143, 86, 48, 0.14)",
    barFill: "#A86640",
    rule: "#D4956A",
  },
  sage: {
    bg: "#F7EFF4",
    fg: "#261B29",
    muted: "#6B556E",
    border: "#E3D0DC",
    accent: "#5D3355",
    barTrack: "rgba(93, 51, 85, 0.14)",
    barFill: "#7E4C75",
    rule: "#7E4C75",
  },
  plum: {
    bg: "#572D4F",
    fg: "#FCF8FB",
    muted: "#E4CFE0",
    border: "#74416B",
    accent: "#F0BE93",
    barTrack: "rgba(252, 248, 251, 0.18)",
    barFill: "#E0A679",
    rule: "#E0A679",
  },
  paper: {
    bg: "#FAF6F3",
    fg: "#211A23",
    muted: "#6B606E",
    border: "#E6DCE3",
    accent: "#6D3B63",
    barTrack: "rgba(33, 26, 35, 0.1)",
    barFill: "#9B6490",
    rule: "#6D3B63",
  },
};

function Marginalia({
  text,
  palette,
  compact,
}: {
  text: string;
  palette: PaletteStyle;
  compact?: boolean;
}) {
  return (
    <Box pl={3} py={0.5} borderLeft="2px solid" borderColor={palette.rule}>
      <Text
        fontFamily={EDITORIAL_TOKENS.fonts.serif}
        fontStyle="italic"
        fontSize={compact ? "11.5px" : "xs"}
        lineHeight="1.5"
        color={palette.fg}
        opacity={0.92}
      >
        {text}
      </Text>
    </Box>
  );
}

function CardColophon({
  deck,
  palette,
  leftText,
}: {
  deck: WrappedDeck;
  palette: PaletteStyle;
  leftText?: string;
}) {
  return (
    <Flex justify="space-between" align="baseline" gap={2} pt={1} lineHeight="1">
      <Text
        fontFamily={EDITORIAL_TOKENS.fonts.display}
        fontSize="12px"
        fontWeight={600}
        lineHeight="1"
        color={palette.fg}
      >
        {leftText || "JawaShelf"}
        {!leftText && (
          <Text as="span" color={palette.accent}>
            .
          </Text>
        )}
      </Text>
      <Text
        fontFamily={EDITORIAL_TOKENS.fonts.mono}
        fontSize="10px"
        lineHeight="1"
        letterSpacing="0.04em"
        color={palette.muted}
        whiteSpace="nowrap"
      >
        {deck.window.shortLabel}
      </Text>
    </Flex>
  );
}

function DustJacketCard({
  card,
  deck,
  caption,
  compact,
}: {
  card: WrappedCard;
  deck: WrappedDeck;
  caption: string;
  compact?: boolean;
}) {
  const p = PALETTES.aubergine;
  return (
    <Flex
      position="relative"
      overflow="hidden"
      direction="column"
      justify="space-between"
      borderRadius="24px"
      border="1px solid"
      borderColor="#4B3853"
      bg="linear-gradient(160deg, #2B1E30 0%, #1E1522 100%)"
      color={p.fg}
      p={compact ? 5 : 6}
      minH={compact ? "420px" : "520px"}
      w="100%"
      maxW={compact ? "330px" : "400px"}
      mx="auto"
      boxShadow="0 24px 48px -20px rgba(16, 10, 20, 0.55)"
    >
      <Box
        pointerEvents="none"
        position="absolute"
        inset="10px"
        borderRadius="16px"
        border="1px solid rgba(224, 166, 121, 0.24)"
      />
      <Box
        position="absolute"
        top="14px"
        right="22px"
        display="flex"
        flexDirection="column"
        alignItems="center"
        pointerEvents="none"
      >
        <Box
          w="34px"
          h="52px"
          bg="rgba(224, 166, 121, 0.16)"
          borderX="1px solid rgba(224, 166, 121, 0.35)"
          clipPath="polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)"
          display="flex"
          alignItems="flex-start"
          justifyContent="center"
          pt={1}
        >
          <JawaMascot mood={card.mood || "success"} size={28} showBadge={false} />
        </Box>
      </Box>

      <Box position="relative" zIndex={1} pr="44px">
        <Badge
          px={2.5}
          py={0.5}
          mb={4}
          borderRadius="full"
          fontSize="10px"
          fontWeight={600}
          letterSpacing="0.06em"
          textTransform="uppercase"
          bg="rgba(224, 166, 121, 0.14)"
          color="#F0BE93"
          border="1px solid rgba(224, 166, 121, 0.38)"
        >
          {card.badge || deck.tierLabel}
        </Badge>
        <Text
          fontFamily={EDITORIAL_TOKENS.fonts.display}
          fontSize={compact ? "48px" : "60px"}
          fontWeight={600}
          lineHeight="0.98"
          letterSpacing="-0.03em"
          color="#FAF4F0"
        >
          {card.heroStat}
        </Text>
        <Text fontSize={compact ? "xs" : "sm"} color="#C9B7CE" mt={2}>
          {card.heroSubtitle}
        </Text>
      </Box>

      <Stack spacing={3} align="center" my={4} position="relative" zIndex={1}>
        <Box w="48px" h="1px" bg="rgba(224, 166, 121, 0.55)" />
        <HStack spacing={2} flexWrap="wrap" justify="center">
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.mono}
            fontSize="10px"
            letterSpacing="0.1em"
            textTransform="uppercase"
            color="#E0A679"
          >
            {deck.readingTexture}
          </Text>
          <Text color="#6C5873" fontSize="xs">
            ·
          </Text>
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.mono}
            fontSize="10px"
            letterSpacing="0.06em"
            color="#C9B7CE"
          >
            {deck.genreDrift.label}
          </Text>
        </HStack>
        <Box w="48px" h="1px" bg="rgba(224, 166, 121, 0.55)" />
      </Stack>

      <Stack spacing={3} position="relative" zIndex={1}>
        <Marginalia text={caption} palette={p} compact={compact} />
        <CardColophon deck={deck} palette={p} />
      </Stack>
    </Flex>
  );
}

function SpineStackCard({
  card,
  deck,
  caption,
  compact,
}: {
  card: WrappedCard;
  deck: WrappedDeck;
  caption: string;
  compact?: boolean;
}) {
  const reduced = useHydratedReducedMotion();
  const p = PALETTES.paper;
  const activeTotal = deck.totals.finishedCount + deck.totals.readingCount;
  const queuedTotal = deck.totals.wantCount;
  const spines = [
    {
      label: "Finished",
      value: deck.totals.finishedCount,
      color: "#462240",
      ink: "#FAF4F0",
      ribbon: deck.totals.finishedCount > 0,
    },
    {
      label: "Reading",
      value: deck.totals.readingCount,
      color: "#7E4C75",
      ink: "#FAF4F0",
      ribbon: deck.totals.readingCount > 0,
    },
    {
      label: "Want",
      value: queuedTotal,
      color: "#D4956A",
      ink: "#211A23",
      ribbon: false,
    },
  ];
  const maxVal = Math.max(1, ...spines.map((s) => s.value));

  return (
    <Flex
      direction="column"
      justify="space-between"
      borderRadius="24px"
      border="1px solid"
      borderColor="#E4D7DF"
      bg="#FAF5F2"
      color={p.fg}
      p={compact ? 5 : 6}
      minH={compact ? "420px" : "520px"}
      w="100%"
      maxW={compact ? "330px" : "400px"}
      mx="auto"
      boxShadow="0 20px 42px -18px rgba(33, 26, 35, 0.22)"
    >
      <Box>
        <Text
          fontFamily={EDITORIAL_TOKENS.fonts.mono}
          fontSize="10px"
          fontWeight={700}
          color={p.accent}
          letterSpacing="0.12em"
          textTransform="uppercase"
          mb={2}
        >
          Spine Stack Ratio
        </Text>
        <Text
          fontFamily={EDITORIAL_TOKENS.fonts.display}
          fontSize={compact ? "34px" : "42px"}
          fontWeight={600}
          lineHeight="1.05"
          color={p.fg}
        >
          {activeTotal} <Text as="span" color={p.muted} fontSize="0.55em">to</Text> {queuedTotal}
        </Text>
        <Text fontSize={compact ? "xs" : "sm"} color={p.muted} mt={1}>
          active &amp; finished vs. want to read
        </Text>
      </Box>

      <Box my={4}>
        <Flex
          align="flex-end"
          justify="center"
          gap={3.5}
          h={compact ? "156px" : "188px"}
          px={2}
          borderBottom="3px solid #D9C8D3"
        >
          {spines.map((s, idx) => {
            const w = Math.round(46 + (s.value / maxVal) * 34);
            const hPct = Math.round(42 + (s.value / maxVal) * 54);
            return (
              <MotionBox
                key={s.label}
                position="relative"
                w={`${w}px`}
                h={`${hPct}%`}
                borderRadius="5px 5px 1px 1px"
                bg={s.color}
                color={s.ink}
                display="flex"
                flexDirection="column"
                alignItems="center"
                justifyContent="space-between"
                py={2.5}
                px={1}
                cursor="default"
                boxShadow="inset 4px 0 8px rgba(255,255,255,0.12), inset -3px 0 8px rgba(0,0,0,0.18)"
                initial={reduced ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={reduced ? undefined : { rotate: idx === 1 ? 0 : idx === 0 ? -3 : 3, y: -4 }}
                whileTap={reduced ? undefined : { scale: 0.97 }}
                transition={{
                  type: "spring",
                  stiffness: 280,
                  damping: 22,
                  delay: reduced ? 0 : idx * 0.08,
                }}
              >
                {s.ribbon && (
                  <Box
                    position="absolute"
                    top="-8px"
                    right="9px"
                    w="8px"
                    h="18px"
                    bg="#E0A679"
                    clipPath="polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%)"
                  />
                )}
                <Box w="66%" h="1px" bg="currentColor" opacity={0.3} />
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.display}
                  fontSize={compact ? "xl" : "2xl"}
                  fontWeight={700}
                  lineHeight="1"
                >
                  {s.value}
                </Text>
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.mono}
                  fontSize="8.5px"
                  fontWeight={700}
                  letterSpacing="0.06em"
                  textTransform="uppercase"
                  opacity={0.85}
                >
                  {s.label}
                </Text>
                <Box w="66%" h="1px" bg="currentColor" opacity={0.3} />
              </MotionBox>
            );
          })}
        </Flex>
        <Flex justify="space-between" mt={2} fontSize="10px" fontFamily={EDITORIAL_TOKENS.fonts.mono} color={p.muted}>
          <Text>Rabbit-hole {deck.rabbitHole.ratio}×</Text>
          <Text>{deck.genreDrift.label}</Text>
        </Flex>
      </Box>

      <Stack spacing={3}>
        <Marginalia text={caption} palette={p} compact={compact} />
        <CardColophon deck={deck} palette={p} />
      </Stack>
    </Flex>
  );
}

function MarginRulerCard({
  card,
  deck,
  caption,
  compact,
}: {
  card: WrappedCard;
  deck: WrappedDeck;
  caption: string;
  compact?: boolean;
}) {
  const [activeHour, setActiveHour] = useState<number | null>(deck.peakHour);
  const p = PALETTES.apricot;

  const selectedBin =
    activeHour !== null
      ? deck.hourStrip[activeHour] ?? null
      : deck.peakHour !== null
      ? deck.hourStrip[deck.peakHour] ?? null
      : null;

  return (
    <Flex
      direction="column"
      justify="space-between"
      borderRadius="24px"
      border="1px solid"
      borderColor="#E8D2C6"
      bg="#FCF3EE"
      backgroundImage="repeating-linear-gradient(to bottom, transparent 0, transparent 27px, rgba(109, 59, 99, 0.08) 28px)"
      color={p.fg}
      p={compact ? 5 : 6}
      minH={compact ? "420px" : "520px"}
      w="100%"
      maxW={compact ? "330px" : "400px"}
      mx="auto"
      boxShadow="0 20px 42px -18px rgba(33, 26, 35, 0.22)"
    >
      <Box>
        <Text
          fontFamily={EDITORIAL_TOKENS.fonts.mono}
          fontSize="10px"
          fontWeight={700}
          color="#6D3B63"
          letterSpacing="0.12em"
          textTransform="uppercase"
          mb={2}
        >
          Notebook Margin · Peak Hour
        </Text>
        <Text
          fontFamily={EDITORIAL_TOKENS.fonts.display}
          fontSize={compact ? "26px" : "31px"}
          fontWeight={600}
          lineHeight="1.12"
          color="#261B29"
        >
          {card.heroStat}
        </Text>
        <Text fontSize={compact ? "xs" : "sm"} color="#6E5850" mt={1}>
          {card.heroSubtitle}
        </Text>
      </Box>

      <Box my={5}>
        <Flex justify="space-between" align="center" mb={2.5} minH="22px">
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.mono}
            fontSize="10px"
            color="#6D3B63"
            fontWeight={700}
          >
            {selectedBin
              ? `${selectedBin.label} · ${selectedBin.count} ${selectedBin.count === 1 ? "moment" : "moments"}`
              : "Tap or hover a tick"}
          </Text>
          {deck.peakHour !== null && (
            <Badge
              fontSize="9px"
              borderRadius="full"
              px={2}
              py={0}
              bg="rgba(109, 59, 99, 0.12)"
              color="#6D3B63"
              textTransform="none"
            >
              Peak
            </Badge>
          )}
        </Flex>

        <Flex align="flex-end" h="92px" gap="2px" borderBottom="1.5px solid #6D3B63">
          {deck.hourStrip.map((bin) => {
            const isSelected = selectedBin?.hour === bin.hour;
            const tickH = Math.max(bin.count > 0 ? 18 : 8, Math.round(bin.ratio * 76));
            return (
              <Box
                key={bin.hour}
                as="button"
                type="button"
                aria-label={`${bin.label}: ${bin.count} events`}
                flex={1}
                h="100%"
                display="flex"
                flexDirection="column"
                alignItems="center"
                justifyContent="flex-end"
                bg="transparent"
                cursor="pointer"
                onMouseEnter={() => setActiveHour(bin.hour)}
                onFocus={() => setActiveHour(bin.hour)}
                onClick={() => setActiveHour(bin.hour)}
                _focusVisible={{ outline: "none" }}
              >
                {(bin.isPeak || isSelected) && (
                  <Box
                    w={bin.isPeak ? "8px" : "6px"}
                    h={bin.isPeak ? "8px" : "6px"}
                    borderRadius="full"
                    bg={bin.isPeak ? "#6D3B63" : "#C4784A"}
                    mb="2px"
                  />
                )}
                <Box
                  w={isSelected || bin.isPeak ? "3px" : "1.5px"}
                  h={`${tickH}px`}
                  borderRadius="full"
                  bg={
                    bin.isPeak
                      ? "#6D3B63"
                      : bin.count > 0
                      ? "#9A668F"
                      : "rgba(109, 59, 99, 0.2)"
                  }
                />
              </Box>
            );
          })}
        </Flex>
        <Flex
          justify="space-between"
          fontFamily={EDITORIAL_TOKENS.fonts.mono}
          fontSize="9px"
          color="#70534A"
          mt={1.5}
        >
          <Text>12a</Text>
          <Text>6a</Text>
          <Text>12p</Text>
          <Text>6p</Text>
          <Text>11p</Text>
        </Flex>
      </Box>

      <Stack spacing={3}>
        <Marginalia text={caption} palette={{ ...p, rule: "#6D3B63" }} compact={compact} />
        <CardColophon deck={deck} palette={p} />
      </Stack>
    </Flex>
  );
}

function CatalogIndexCard({
  card,
  deck,
  caption,
  compact,
}: {
  card: WrappedCard;
  deck: WrappedDeck;
  caption: string;
  compact?: boolean;
}) {
  const p = PALETTES.fig;
  return (
    <Flex
      direction="column"
      justify="space-between"
      borderRadius="18px"
      border="1px solid"
      borderColor="#DEC6D8"
      bg="#FBF6F9"
      color={p.fg}
      minH={compact ? "420px" : "520px"}
      w="100%"
      maxW={compact ? "330px" : "400px"}
      mx="auto"
      overflow="hidden"
      boxShadow="0 20px 42px -18px rgba(33, 26, 35, 0.2)"
    >
      <Flex
        justify="space-between"
        align="center"
        px={compact ? 5 : 6}
        py={2.5}
        bg="#F2E6EF"
        borderBottom="1.5px solid #D6B8CE"
        fontFamily={EDITORIAL_TOKENS.fonts.mono}
        fontSize="9.5px"
        color="#6D3B63"
        letterSpacing="0.06em"
      >
        <Text fontWeight={700}>CATALOG · SIGNALS</Text>
        <Text>{deck.receipt.callNumber.split(" · ")[1] || "IDX"}</Text>
      </Flex>

      <Flex direction="column" justify="space-between" flex={1} p={compact ? 5 : 6}>
        <Box>
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize={compact ? "28px" : "36px"}
            fontWeight={600}
            lineHeight="1.08"
            color={p.fg}
          >
            {card.heroStat}
          </Text>
          <Text fontSize={compact ? "xs" : "sm"} color={p.muted} mt={1}>
            {card.heroSubtitle}
          </Text>
        </Box>

        <Stack spacing={3.5} my={4}>
          {card.bars && card.bars.length > 0 && (
            <Stack spacing={2.5}>
              {card.bars.map((bar, idx) => (
                <Box key={bar.label}>
                  <Flex justify="space-between" fontSize="xs" fontWeight={600} mb={1}>
                    <Text noOfLines={1}>{bar.label}</Text>
                    <Text fontFamily={EDITORIAL_TOKENS.fonts.mono} fontSize="11px" color={p.accent}>
                      {bar.display}
                    </Text>
                  </Flex>
                  <Box h="8px" bg="rgba(109, 59, 99, 0.1)" borderRadius="2px" overflow="hidden">
                    <Box
                      h="100%"
                      w={`${Math.max(10, Math.round((bar.value / Math.max(1, bar.max)) * 100))}%`}
                      bg={idx === 0 ? "#6D3B63" : idx === 1 ? "#8E5A83" : "#B98BAE"}
                      borderRadius="0 2px 2px 0"
                    />
                  </Box>
                </Box>
              ))}
            </Stack>
          )}

          {card.tags && card.tags.length > 0 && (
            <Box pt={1}>
              <Text
                fontFamily={EDITORIAL_TOKENS.fonts.mono}
                fontSize="9px"
                fontWeight={700}
                color={p.muted}
                letterSpacing="0.08em"
                textTransform="uppercase"
                mb={1.5}
              >
                Explore Search Seeds
              </Text>
              <Wrap spacing={1.5}>
                {card.tags.map((tag) => (
                  <WrapItem key={tag}>
                    <Box
                      as={NextLink}
                      href={`/explore?q=${encodeURIComponent(tag)}`}
                      display="inline-flex"
                      alignItems="center"
                      px={2.5}
                      py={1}
                      borderRadius="4px"
                      bg="#F2E6EF"
                      border="1px solid #D7C2D2"
                      borderTop="2px solid #6D3B63"
                      fontFamily={EDITORIAL_TOKENS.fonts.mono}
                      fontSize="10px"
                      fontWeight={600}
                      color="#462240"
                      _hover={{ bg: "#E9D7E5" }}
                    >
                      {tag}
                    </Box>
                  </WrapItem>
                ))}
              </Wrap>
            </Box>
          )}
        </Stack>

        <Stack spacing={3}>
          <Marginalia text={caption} palette={p} compact={compact} />
          <CardColophon deck={deck} palette={p} />
        </Stack>
      </Flex>
    </Flex>
  );
}

export function WrappedDeckCard({
  card,
  deck,
  tone,
  aiCaption,
  aiReceiptTitle,
  aiReceiptDiagnosis,
  compact = false,
}: WrappedDeckCardProps) {
  const caption =
    aiCaption?.trim() ||
    (tone === "roast" ? card.commentary.roast : card.commentary.nice);

  if (card.kind === "cover") {
    return (
      <DustJacketCard card={card} deck={deck} caption={caption} compact={compact} />
    );
  }
  if (card.kind === "vs") {
    return (
      <SpineStackCard card={card} deck={deck} caption={caption} compact={compact} />
    );
  }
  if (card.kind === "hours") {
    return (
      <MarginRulerCard card={card} deck={deck} caption={caption} compact={compact} />
    );
  }
  if (card.kind === "signals") {
    return (
      <CatalogIndexCard card={card} deck={deck} caption={caption} compact={compact} />
    );
  }
  if (card.kind === "receipt") {
    return (
      <Flex
        direction="column"
        justify="center"
        bg="#1F1723"
        border="1px solid"
        borderColor="#3D2E42"
        borderRadius="24px"
        p={compact ? 4 : 5}
        minH={compact ? "420px" : "520px"}
        w="100%"
        maxW={compact ? "330px" : "400px"}
        mx="auto"
        boxShadow="0 22px 46px -20px rgba(15, 9, 18, 0.55)"
      >
        <ExLibrisCard
          deck={deck}
          tone={tone}
          overrideTitle={aiReceiptTitle}
          overrideNote={aiReceiptDiagnosis}
          showActions={false}
          compact
          tilt={!compact}
        />
      </Flex>
    );
  }

  const p = PALETTES[card.palette] ?? PALETTES.sage;

  return (
    <Flex
      direction="column"
      justify="space-between"
      borderRadius="24px"
      border="1px solid"
      borderColor={p.border}
      bg={p.bg}
      color={p.fg}
      p={compact ? 5 : 6}
      minH={compact ? "420px" : "520px"}
      w="100%"
      maxW={compact ? "330px" : "400px"}
      mx="auto"
      boxShadow="0 22px 46px -20px rgba(24, 14, 28, 0.25)"
    >
      <Box>
        <Flex align="center" justify="space-between" gap={2} mb={2.5}>
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.mono}
            fontSize="10px"
            fontWeight={700}
            color={p.accent}
            letterSpacing="0.1em"
            textTransform="uppercase"
          >
            {card.eyebrow}
          </Text>
          {card.badge && (
            <Badge
              px={2.5}
              py={0.5}
              borderRadius="full"
              fontSize="10px"
              fontWeight={600}
              textTransform="none"
              bg="rgba(109,59,99,0.1)"
              color={p.accent}
              border="1px solid rgba(109,59,99,0.22)"
            >
              {card.badge}
            </Badge>
          )}
        </Flex>

        <Text
          fontFamily={EDITORIAL_TOKENS.fonts.display}
          fontSize={compact ? "42px" : "52px"}
          fontWeight={600}
          lineHeight="1.05"
          letterSpacing="-0.03em"
          color={p.fg}
        >
          {card.heroStat}
        </Text>
        <Text fontSize={compact ? "xs" : "sm"} color={p.muted} fontWeight={500} mt={1.5}>
          {card.heroSubtitle}
        </Text>
      </Box>

      <Box my={4} flex={1} display="flex" flexDirection="column" justifyContent="center">
        {card.kind === "streak" && (
          <Box>
            <Grid
              templateColumns={
                deck.window.period === "year" ? "repeat(13, 1fr)" : "repeat(7, 1fr)"
              }
              gap={deck.window.period === "week" ? 2 : 1.5}
              mb={3}
            >
              {deck.dayStrip.map((cell) => {
                const fill = cell.isPeak
                  ? "#D4956A"
                  : cell.level === 4
                  ? "#572D4F"
                  : cell.level === 3
                  ? "#6D3B63"
                  : cell.level === 2
                  ? "#9A668F"
                  : cell.level === 1
                  ? "#C8A6C1"
                  : cell.isGhost
                  ? "rgba(212, 149, 106, 0.22)"
                  : p.barTrack;
                return (
                  <Box
                    key={cell.dateKey}
                    aspectRatio={1}
                    borderRadius={deck.window.period === "week" ? "10px" : "4px"}
                    bg={fill}
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    title={`${cell.label}: score ${cell.score}`}
                  >
                    {deck.window.period === "week" && (
                      <Text
                        fontSize="9px"
                        fontWeight={700}
                        color={cell.level >= 2 || cell.isPeak ? "#FFFFFF" : p.muted}
                      >
                        {cell.shortLabel.slice(0, 1)}
                      </Text>
                    )}
                  </Box>
                );
              })}
            </Grid>
            <HStack spacing={3} fontSize="10px" color={p.muted} fontWeight={600}>
              <HStack spacing={1}>
                <Box w="8px" h="8px" borderRadius="2px" bg="#6D3B63" />
                <Text>active</Text>
              </HStack>
              <HStack spacing={1}>
                <Box w="8px" h="8px" borderRadius="2px" bg="#D4956A" />
                <Text>peak</Text>
              </HStack>
              <HStack spacing={1}>
                <Box w="8px" h="8px" borderRadius="2px" bg={p.barTrack} />
                <Text>quiet</Text>
              </HStack>
            </HStack>
          </Box>
        )}

        {card.kind === "ghost" && (
          <Stack spacing={2.5}>
            {card.ghostBooks && card.ghostBooks.length > 0 ? (
              card.ghostBooks.slice(0, 3).map((book) => (
                <Flex
                  key={book.id}
                  align="center"
                  justify="space-between"
                  gap={3}
                  py={2}
                  borderBottom="1px solid"
                  borderColor={p.border}
                >
                  <Box minW={0} flex={1}>
                    <Text fontFamily={EDITORIAL_TOKENS.fonts.display} fontSize="xs" fontWeight={600} noOfLines={1}>
                      {book.title}
                    </Text>
                    <Text fontSize="10px" color={p.muted} noOfLines={1}>
                      {book.author} · {book.shelf === "reading" ? `${book.progressPercent}% read` : "Queued"}
                    </Text>
                  </Box>
                  <Text
                    flexShrink={0}
                    fontFamily={EDITORIAL_TOKENS.fonts.mono}
                    fontSize="10px"
                    fontWeight={600}
                    color={p.accent}
                  >
                    {book.daysIdle}d quiet
                  </Text>
                </Flex>
              ))
            ) : (
              <Flex justify="center" py={2}>
                <JawaMascot mood="success" size={compact ? 84 : 102} showBadge={false} />
              </Flex>
            )}
          </Stack>
        )}

        {card.kind === "peak" && (
          <Stack spacing={3} align="center">
            <Flex
              w="100%"
              justify="space-around"
              py={3}
              borderTop="1px solid"
              borderBottom="1px solid"
              borderColor={p.border}
            >
              {[
                { label: "Searches", value: deck.totals.searchCount },
                { label: "Previews", value: deck.totals.previewCount },
                { label: "Rabbit-hole", value: `${deck.rabbitHole.ratio}×` },
              ].map((s) => (
                <Box key={s.label} textAlign="center">
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.display}
                    fontSize="2xl"
                    fontWeight={600}
                    color={p.accent}
                    lineHeight="1"
                  >
                    {s.value}
                  </Text>
                  <Text fontSize="10px" fontWeight={600} color={p.muted} mt={1}>
                    {s.label}
                  </Text>
                </Box>
              ))}
            </Flex>
            <JawaMascot mood="excited" size={compact ? 62 : 76} showBadge={false} />
          </Stack>
        )}
      </Box>

      <Stack spacing={3}>
        <Marginalia text={caption} palette={p} compact={compact} />
        <CardColophon deck={deck} palette={p} />
      </Stack>
    </Flex>
  );
}

export default WrappedDeckCard;
