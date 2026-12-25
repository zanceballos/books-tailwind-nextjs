import React, { useEffect, useState } from "react";
import { Box, Flex, HStack, Text, VStack } from "@chakra-ui/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import { JawaMascot } from "./mascots/JawaMascot";

export interface JawaScavengingLoaderProps {
  /** Optional externally driven phase (0 = Mood, 1 = Archives, 2 = Filtering) */
  phase?: 0 | 1 | 2;
}

const SCAVENGING_PHASES = [
  {
    step: "Mood Analysis",
    caption: "Uttini!! Decoding your reading mood...",
  },
  {
    step: "Catalog Search",
    caption: "Scavenging the Sandcrawler archives for verified editions...",
  },
  {
    step: "Cover Check",
    caption: "Polishing covers and tossing out missing-image duds...",
  },
] as const;

const TOSSED_BOOKS = [
  {
    id: "book-left-high",
    cover: EDITORIAL_TOKENS.colors.accent,
    spine: EDITORIAL_TOKENS.colors.accentActive,
    x: [0, -56, -86],
    y: [18, -44, 14],
    rotate: [0, -28, -54],
    delay: 0,
  },
  {
    id: "book-right-high",
    cover: EDITORIAL_TOKENS.colors.apricot,
    spine: EDITORIAL_TOKENS.colors.apricotInk,
    x: [0, 58, 90],
    y: [16, -48, 12],
    rotate: [0, 30, 58],
    delay: 0.45,
  },
  {
    id: "page-left-mid",
    cover: EDITORIAL_TOKENS.colors.canvas,
    spine: EDITORIAL_TOKENS.colors.borderStrong,
    x: [0, -40, -68],
    y: [12, -56, -8],
    rotate: [-6, -18, -36],
    delay: 0.9,
  },
  {
    id: "book-right-mid",
    cover: EDITORIAL_TOKENS.colors.aubergine,
    spine: EDITORIAL_TOKENS.colors.accent,
    x: [0, 44, 74],
    y: [14, -38, 18],
    rotate: [6, 22, 46],
    delay: 1.35,
  },
] as const;

const HOOD_SPARKLES = [
  { id: "sp-1", top: "18px", left: "38%", size: 11, delay: 0 },
  { id: "sp-2", top: "26px", right: "34%", size: 9, delay: 0.5 },
  { id: "sp-3", top: "54px", left: "26%", size: 8, delay: 0.9 },
  { id: "sp-4", top: "52px", right: "26%", size: 10, delay: 1.2 },
] as const;

const MotionBox = motion(Box);
const MotionText = motion(Text);

function useHydratedReducedMotion(): boolean {
  const osReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted && Boolean(osReduced);
}

/**
 * Dedicated Framer Motion Jawa Scavenging Stage shown while Jawa AI decodes
 * the user's mood, fetches verified Google Books editions, and filters covers.
 */
export function JawaScavengingLoader({ phase }: JawaScavengingLoaderProps) {
  const reduced = useHydratedReducedMotion();
  const [autoPhase, setAutoPhase] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    if (typeof phase === "number") return;
    setAutoPhase(0);
    const t1 = setTimeout(() => setAutoPhase(1), 1300);
    const t2 = setTimeout(() => setAutoPhase(2), 2800);
    const cycle = setInterval(() => {
      setAutoPhase((prev) => (((prev + 1) % 3) as 0 | 1 | 2));
    }, 4400);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearInterval(cycle);
    };
  }, [phase]);

  const activeIndex = typeof phase === "number" ? phase : autoPhase;
  const activePhase = SCAVENGING_PHASES[activeIndex];

  return (
    <MotionBox
      initial={reduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
      transition={{ duration: reduced ? 0 : 0.28, ease: "easeOut" }}
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      boxShadow={EDITORIAL_TOKENS.shadows.card}
      borderRadius="20px"
      py={{ base: 9, md: 11 }}
      px={{ base: 5, md: 8 }}
    >
      <VStack spacing={5} align="center" justify="center" textAlign="center">
        {/* Visual Scavenging Stage */}
        <Box
          position="relative"
          w={{ base: "240px", sm: "280px" }}
          h="176px"
          display="flex"
          alignItems="center"
          justifyContent="center"
          overflow="visible"
        >
          {/* Soft Warm Parchment Stage Halo */}
          <Box
            position="absolute"
            w="168px"
            h="128px"
            bottom="12px"
            borderRadius="999px"
            bg={EDITORIAL_TOKENS.colors.surface}
            opacity={0.9}
          />

          {/* Pulsing Apricot Gold Sparkle Particles around the Hood */}
          {HOOD_SPARKLES.map((sp) => (
            <MotionBox
              key={sp.id}
              position="absolute"
              top={sp.top}
              left={"left" in sp ? sp.left : undefined}
              right={"right" in sp ? sp.right : undefined}
              pointerEvents="none"
              animate={
                reduced
                  ? { opacity: 0.7 }
                  : {
                      opacity: [0.2, 1, 0.2],
                      scale: [0.7, 1.2, 0.7],
                      y: [0, -4, 0],
                    }
              }
              transition={{
                duration: 1.8,
                delay: sp.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <svg width={sp.size} height={sp.size} viewBox="0 0 14 14" fill="none">
                <path
                  d="M7 0.5L8.5 5.5L13.5 7L8.5 8.5L7 13.5L5.5 8.5L0.5 7L5.5 5.5L7 0.5Z"
                  fill={EDITORIAL_TOKENS.colors.apricot}
                />
              </svg>
            </MotionBox>
          ))}

          {/* Arcing Mini Book Silhouettes Tossed Out From Behind the Jawa */}
          {!reduced &&
            TOSSED_BOOKS.map((item) => (
              <MotionBox
                key={item.id}
                position="absolute"
                top="62px"
                left="50%"
                ml="-11px"
                zIndex={0}
                pointerEvents="none"
                animate={{
                  x: [...item.x],
                  y: [...item.y],
                  rotate: [...item.rotate],
                  opacity: [0, 1, 0],
                  scale: [0.68, 1, 0.78],
                }}
                transition={{
                  duration: 1.85,
                  delay: item.delay,
                  repeat: Infinity,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <svg width="24" height="30" viewBox="0 0 24 30" fill="none">
                  <rect
                    x="1.5"
                    y="1.5"
                    width="21"
                    height="27"
                    rx="3"
                    fill={item.cover}
                    stroke={EDITORIAL_TOKENS.colors.ink}
                    strokeWidth="1.5"
                  />
                  <rect x="4" y="2.5" width="3" height="25" fill={item.spine} opacity="0.65" />
                  <path
                    d="M10 9H18M10 13.5H16.5"
                    stroke={
                      item.cover === EDITORIAL_TOKENS.colors.canvas
                        ? EDITORIAL_TOKENS.colors.accent
                        : EDITORIAL_TOKENS.colors.canvas
                    }
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    opacity="0.8"
                  />
                </svg>
              </MotionBox>
            ))}

          {/* Scavenging Jawa Hopping Side-to-Side */}
          <MotionBox
            position="relative"
            zIndex={2}
            animate={
              reduced
                ? undefined
                : {
                    x: [-14, 14, -10, 10, 0],
                    y: [0, -7, 0, -5, 0],
                    rotate: [-4, 4, -2, 2, 0],
                  }
            }
            transition={{
              duration: 2.3,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <JawaMascot mood="searching" size={132} showBadge={false} />
          </MotionBox>
        </Box>

        {/* Cross-Fading Live Phase Caption */}
        <VStack spacing={3} maxW="460px">
          <Flex minH="30px" align="center" justify="center">
            <AnimatePresence mode="wait">
              <MotionText
                key={activePhase.caption}
                initial={reduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: reduced ? 0 : 0.24, ease: "easeOut" }}
                fontFamily={EDITORIAL_TOKENS.fonts.serif}
                fontStyle="italic"
                fontSize={{ base: "md", md: "17px" }}
                color={EDITORIAL_TOKENS.colors.ink}
              >
                {activePhase.caption}
              </MotionText>
            </AnimatePresence>
          </Flex>

          {/* Subtle Editorial Step Dots */}
          <HStack spacing={2} justify="center" aria-label={`Phase: ${activePhase.step}`}>
            {SCAVENGING_PHASES.map((p, idx) => {
              const isActive = idx === activeIndex;
              return (
                <Box
                  key={p.step}
                  h="5px"
                  w={isActive ? "22px" : "6px"}
                  borderRadius="full"
                  bg={
                    isActive
                      ? EDITORIAL_TOKENS.colors.accent
                      : EDITORIAL_TOKENS.colors.borderStrong
                  }
                  transition="all 0.25s ease"
                />
              );
            })}
          </HStack>
        </VStack>
      </VStack>
    </MotionBox>
  );
}

export default JawaScavengingLoader;
