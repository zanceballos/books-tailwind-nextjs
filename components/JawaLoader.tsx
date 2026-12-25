import React, { useEffect, useState } from "react";
import { Box, Flex, HStack, Text, VStack } from "@chakra-ui/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import { JawaMascot } from "./mascots/JawaMascot";

export interface JawaLoaderProps {
  /** Compact inline mode for Book Details "Jawa Insights" card & smaller panels */
  compact?: boolean;
  /** Optional override caption; omit to cycle the rotating Jawa captions every 2.2s */
  caption?: string;
  /** Optional dark surface variant (e.g. inside Deep Aubergine panels) */
  tone?: "light" | "dark";
}

export const JAWA_LOADER_CAPTIONS = [
  "Uttini!! Scavenging the archives for your exact mood...",
  "Checking the Sandcrawler's hidden bookshelves...",
  "Trading droids for rare editions...",
  "Sorting through a galaxy of stories...",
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
 * Animated Jawa AI loader powered by JawaMascot (mood="searching") with scavenging bounce,
 * warm apricot eye-glow pulse, orbiting sparkles/mini-pages, and rotating Star Wars Jawa captions.
 */
export function JawaLoader({
  compact = false,
  caption,
  tone = "light",
}: JawaLoaderProps) {
  const reduced = useHydratedReducedMotion();
  const [captionIndex, setCaptionIndex] = useState(0);

  useEffect(() => {
    if (caption) return;
    const interval = setInterval(() => {
      setCaptionIndex((prev) => (prev + 1) % JAWA_LOADER_CAPTIONS.length);
    }, 2200);
    return () => clearInterval(interval);
  }, [caption]);

  const activeCaption = caption || JAWA_LOADER_CAPTIONS[captionIndex];
  const isDark = tone === "dark";

  if (compact) {
    return (
      <HStack
        spacing={3.5}
        py={3}
        px={4}
        borderRadius="14px"
        bg={
          isDark
            ? "rgba(250, 248, 249, 0.06)"
            : EDITORIAL_TOKENS.colors.surfaceElevated
        }
        border="1px solid"
        borderColor={
          isDark
            ? EDITORIAL_TOKENS.colors.aubergineBorder
            : EDITORIAL_TOKENS.colors.border
        }
        align="center"
      >
        <Box position="relative" flexShrink={0}>
          <MotionBox
            position="absolute"
            inset="-4px"
            borderRadius="full"
            bg="radial-gradient(circle, rgba(212, 149, 106, 0.34) 0%, rgba(212, 149, 106, 0) 70%)"
            animate={
              reduced
                ? undefined
                : { opacity: [0.4, 0.95, 0.4], scale: [0.92, 1.08, 0.92] }
            }
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          />
          <MotionBox
            position="relative"
            animate={reduced ? undefined : { y: [0, -3, 0] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          >
            <JawaMascot mood="searching" size={56} showBadge={false} />
          </MotionBox>
        </Box>

        <Box flex={1} minW={0}>
          <Text
            fontSize="10px"
            fontWeight={700}
            letterSpacing="0.1em"
            textTransform="uppercase"
            color={
              isDark
                ? EDITORIAL_TOKENS.colors.apricot
                : EDITORIAL_TOKENS.colors.accent
            }
            mb={0.5}
          >
            Jawa AI Scavenging
          </Text>
          <Flex minH="22px" align="center">
            <AnimatePresence mode="wait">
              <MotionText
                key={activeCaption}
                initial={reduced ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.22 }}
                fontFamily={EDITORIAL_TOKENS.fonts.serif}
                fontSize="sm"
                color={
                  isDark
                    ? "rgba(250, 248, 249, 0.88)"
                    : EDITORIAL_TOKENS.colors.inkMuted
                }
              >
                {activeCaption}
              </MotionText>
            </AnimatePresence>
          </Flex>
        </Box>
      </HStack>
    );
  }

  return (
    <VStack
      spacing={4}
      py={8}
      px={5}
      align="center"
      justify="center"
      textAlign="center"
    >
      <Box
        position="relative"
        w="164px"
        h="156px"
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        {/* Pulsing Warm Apricot Aura */}
        <MotionBox
          position="absolute"
          w="122px"
          h="122px"
          borderRadius="full"
          bg={
            isDark
              ? "radial-gradient(circle, rgba(212, 149, 106, 0.34) 0%, rgba(109, 59, 99, 0.16) 55%, rgba(38, 28, 41, 0) 76%)"
              : "radial-gradient(circle, rgba(212, 149, 106, 0.32) 0%, rgba(242, 230, 239, 0.65) 55%, rgba(250, 248, 249, 0) 76%)"
          }
          animate={
            reduced
              ? undefined
              : { scale: [0.92, 1.08, 0.92], opacity: [0.6, 1, 0.6] }
          }
          transition={{ duration: 2.1, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Orbiting Sparkles & Mini-Page Ring */}
        {!reduced && (
          <MotionBox
            position="absolute"
            inset={0}
            animate={{ rotate: 360 }}
            transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
            pointerEvents="none"
          >
            {/* Top-right apricot 4-point sparkle */}
            <Box position="absolute" top="12px" right="18px">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path
                  d="M8 1L9.6 6.4L15 8L9.6 9.6L8 15L6.4 9.6L1 8L6.4 6.4L8 1Z"
                  fill={EDITORIAL_TOKENS.colors.apricot}
                />
              </svg>
            </Box>
            {/* Bottom-left mini floating page */}
            <Box position="absolute" bottom="18px" left="14px">
              <svg width="18" height="20" viewBox="0 0 18 20" fill="none">
                <rect
                  x="1"
                  y="1"
                  width="16"
                  height="18"
                  rx="3"
                  fill={EDITORIAL_TOKENS.colors.canvas}
                  stroke={EDITORIAL_TOKENS.colors.ink}
                  strokeWidth="1.5"
                />
                <path
                  d="M5 7H13M5 11H11M5 15H10"
                  stroke={EDITORIAL_TOKENS.colors.accent}
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </Box>
            {/* Top-left plum dot */}
            <Box
              position="absolute"
              top="28px"
              left="20px"
              w="7px"
              h="7px"
              borderRadius="full"
              bg={EDITORIAL_TOKENS.colors.accent}
              opacity={0.75}
            />
          </MotionBox>
        )}

        {/* Scavenging Bounce Jawa Mascot */}
        <MotionBox
          position="relative"
          zIndex={1}
          animate={reduced ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <JawaMascot mood="searching" size={126} showBadge={false} />
        </MotionBox>
      </Box>

      <VStack spacing={1.5}>
        <Text
          fontSize="11px"
          fontWeight={700}
          letterSpacing="0.11em"
          textTransform="uppercase"
          color={
            isDark
              ? EDITORIAL_TOKENS.colors.apricot
              : EDITORIAL_TOKENS.colors.accent
          }
        >
          Jawa AI · Sandcrawler Archives
        </Text>

        <Flex minH="26px" align="center" justify="center" maxW="420px">
          <AnimatePresence mode="wait">
            <MotionText
              key={activeCaption}
              initial={reduced ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -5 }}
              transition={{ duration: 0.25 }}
              fontFamily={EDITORIAL_TOKENS.fonts.serif}
              fontSize="md"
              color={
                isDark
                  ? "rgba(250, 248, 249, 0.9)"
                  : EDITORIAL_TOKENS.colors.inkMuted
              }
            >
              {activeCaption}
            </MotionText>
          </AnimatePresence>
        </Flex>
      </VStack>
    </VStack>
  );
}

export default JawaLoader;
