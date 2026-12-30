import React, { useState } from "react";
import NextLink from "next/link";
import { Box, Flex, Text } from "@chakra-ui/react";
import { motion } from "framer-motion";
import type { WrappedDeck } from "../../lib/wrappedBuilder";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { useHydratedReducedMotion } from "../motion/MotionPrimitives";

const MotionBox = motion(Box);

export interface MiniWrappedFanProps {
  deck: WrappedDeck;
  compact?: boolean;
}

/**
 * 3 overlapping miniature literary preview cards (Dust Jacket, Spine Stack, Margin Ruler)
 * with subtle GPU-composited hover/tap fanning (`transform` only) and `useReducedMotion()` support.
 * Clicking any mini card jumps straight to `/wrapped?period=week&slide=<index>`.
 */
export function MiniWrappedFan({ deck, compact = false }: MiniWrappedFanProps) {
  const reduced = useHydratedReducedMotion();
  const [fanned, setFanned] = useState(false);

  const cardW = compact ? 52 : 58;
  const cardH = compact ? 70 : 78;

  const pagesStat =
    deck.totals.pagesLogged > 0
      ? `${deck.totals.pagesLogged > 999 ? `${(deck.totals.pagesLogged / 1000).toFixed(1)}k` : deck.totals.pagesLogged}p`
      : `${deck.totals.libraryBooks || deck.totals.totalEvents}`;

  const peakLabel =
    deck.peakHour !== null ? deck.hourStrip[deck.peakHour]?.label ?? "—" : "—";

  const spineMax = Math.max(
    1,
    deck.totals.finishedCount,
    deck.totals.readingCount,
    deck.totals.wantCount
  );
  const finishedH = Math.max(30, Math.round((deck.totals.finishedCount / spineMax) * 100));
  const readingH = Math.max(30, Math.round((deck.totals.readingCount / spineMax) * 100));
  const wantH = Math.max(30, Math.round((deck.totals.wantCount / spineMax) * 100));

  const miniCards = [
    {
      slide: 0,
      label: `Open Dust Jacket slide (${pagesStat})`,
      baseRotate: -11,
      baseX: compact ? -32 : -36,
      baseY: 5,
      fanRotate: -16,
      fanX: compact ? -44 : -50,
      fanY: 2,
      z: 1,
      node: (
        <Flex
          direction="column"
          justify="space-between"
          w={`${cardW}px`}
          h={`${cardH}px`}
          p={1.5}
          borderRadius="8px"
          bg="linear-gradient(155deg, #2B1E30 0%, #1D1421 100%)"
          border="1px solid rgba(224, 166, 121, 0.45)"
          boxShadow="0 8px 18px -6px rgba(18, 10, 22, 0.55)"
          color="#FAF4F0"
        >
          <Box w="12px" h="1px" bg="#E0A679" opacity={0.8} />
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize={compact ? "13px" : "15px"}
            fontWeight={700}
            lineHeight="1"
          >
            {pagesStat}
          </Text>
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.mono}
            fontSize="6.5px"
            letterSpacing="0.08em"
            color="#E0A679"
            textTransform="uppercase"
          >
            Jacket
          </Text>
        </Flex>
      ),
    },
    {
      slide: 1,
      label: "Open Spine Stack slide",
      baseRotate: 0,
      baseX: 0,
      baseY: 0,
      fanRotate: 0,
      fanX: 0,
      fanY: -5,
      z: 3,
      node: (
        <Flex
          direction="column"
          justify="space-between"
          w={`${cardW}px`}
          h={`${cardH}px`}
          p={1.5}
          borderRadius="8px"
          bg="#FAF5F2"
          border="1px solid #DEC6D8"
          boxShadow="0 10px 20px -6px rgba(24, 14, 28, 0.35)"
          color="#211A23"
        >
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.mono}
            fontSize="6px"
            fontWeight={700}
            color="#6D3B63"
            letterSpacing="0.06em"
            textTransform="uppercase"
          >
            Spines
          </Text>
          <Flex
            align="flex-end"
            justify="center"
            gap="3px"
            h={compact ? "30px" : "36px"}
            borderBottom="1.5px solid #D9C8D3"
          >
            <Box w="8px" h={`${finishedH}%`} bg="#462240" borderRadius="2px 2px 0 0" />
            <Box w="8px" h={`${readingH}%`} bg="#7E4C75" borderRadius="2px 2px 0 0" />
            <Box w="8px" h={`${wantH}%`} bg="#D4956A" borderRadius="2px 2px 0 0" />
          </Flex>
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.mono}
            fontSize="6px"
            color="#6B5B6E"
            textAlign="center"
          >
            {deck.totals.finishedCount + deck.totals.readingCount}:{deck.totals.wantCount}
          </Text>
        </Flex>
      ),
    },
    {
      slide: 2,
      label: `Open Margin Ruler slide (peak ${peakLabel})`,
      baseRotate: 11,
      baseX: compact ? 32 : 36,
      baseY: 5,
      fanRotate: 16,
      fanX: compact ? 44 : 50,
      fanY: 2,
      z: 2,
      node: (
        <Flex
          direction="column"
          justify="space-between"
          w={`${cardW}px`}
          h={`${cardH}px`}
          p={1.5}
          borderRadius="8px"
          bg="#FCF3EE"
          backgroundImage="repeating-linear-gradient(to bottom, transparent 0, transparent 9px, rgba(109, 59, 99, 0.1) 10px)"
          border="1px solid #E5CFC2"
          boxShadow="0 8px 18px -6px rgba(24, 14, 28, 0.32)"
          color="#261B29"
        >
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.mono}
            fontSize="6px"
            fontWeight={700}
            color="#6D3B63"
            textTransform="uppercase"
          >
            Peak
          </Text>
          <Flex align="flex-end" justify="space-between" h="20px" borderBottom="1px solid #6D3B63" px="1px">
            {[0.3, 0.55, 1, 0.65, 0.35].map((ratio, i) => (
              <Box
                key={i}
                w="2px"
                h={`${Math.round(ratio * 16)}px`}
                borderRadius="full"
                bg={i === 2 ? "#6D3B63" : "rgba(109,59,99,0.38)"}
              />
            ))}
          </Flex>
          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize="11px"
            fontWeight={700}
            color="#6D3B63"
            lineHeight="1"
          >
            {peakLabel}
          </Text>
        </Flex>
      ),
    },
  ];

  return (
    <Box
      position="relative"
      w={compact ? "148px" : "168px"}
      h={`${cardH + 10}px`}
      flexShrink={0}
      onMouseEnter={() => setFanned(true)}
      onMouseLeave={() => setFanned(false)}
      onFocus={() => setFanned(true)}
      onBlur={() => setFanned(false)}
    >
      {miniCards.map((item) => (
        <MotionBox
          key={item.slide}
          as={NextLink}
          href={`/wrapped?period=week&slide=${item.slide}`}
          aria-label={item.label}
          position="absolute"
          left="50%"
          top="4px"
          ml={`-${cardW / 2}px`}
          zIndex={item.z}
          display="block"
          borderRadius="8px"
          _focusVisible={{
            outline: "none",
            boxShadow: "0 0 0 3px var(--editorial-focus-ring)",
          }}
          initial={false}
          animate={
            reduced
              ? { x: item.baseX, y: item.baseY, rotate: item.baseRotate }
              : fanned
              ? { x: item.fanX, y: item.fanY, rotate: item.fanRotate }
              : { x: item.baseX, y: item.baseY, rotate: item.baseRotate }
          }
          whileTap={reduced ? undefined : { scale: 0.96 }}
          transition={
            reduced
              ? { duration: 0 }
              : { type: "spring", stiffness: 320, damping: 24 }
          }
        >
          {item.node}
        </MotionBox>
      ))}
    </Box>
  );
}

export default MiniWrappedFan;
