import React, { useEffect, useState } from "react";
import { Box, Flex, Text, VStack } from "@chakra-ui/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import { JawaLoader } from "./JawaLoader";

export type BookifyLoaderVariant = "library" | "jawa";

export interface BookifyLoaderProps {
  variant?: BookifyLoaderVariant;
  caption?: string;
  compact?: boolean;
}

const CAPTIONS: Record<BookifyLoaderVariant, readonly string[]> = {
  library: [
    "Opening the library...",
    "Arranging the reading table...",
    "Turning to the next chapter...",
  ],
  jawa: [
    "Jawa is scanning the archives for your mood...",
    "Matching literary atmospheres and pacing...",
    "Verifying editions in the Google Books catalog...",
  ],
};

const MotionBox = motion(Box);
const MotionText = motion(Text);

/**
 * Soulful Framer Motion open-book page-flipping loader with rotating editorial captions.
 */
export function BookifyLoader({
  variant = "library",
  caption,
  compact = false,
}: BookifyLoaderProps) {
  const osReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [captionIndex, setCaptionIndex] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  const prefersReduced = mounted && Boolean(osReduced);

  const messages = CAPTIONS[variant];

  useEffect(() => {
    if (caption || variant === "jawa") return;
    const interval = setInterval(() => {
      setCaptionIndex((prev) => (prev + 1) % messages.length);
    }, 2400);
    return () => clearInterval(interval);
  }, [caption, messages.length, variant]);

  if (variant === "jawa") {
    return <JawaLoader compact={compact} caption={caption} />;
  }

  const activeMessage = caption || messages[captionIndex];
  const svgSize = compact ? 76 : 108;

  return (
    <VStack
      spacing={compact ? 2.5 : 4}
      py={compact ? 4 : 8}
      px={4}
      align="center"
      justify="center"
      textAlign="center"
    >
      <MotionBox
        animate={prefersReduced ? undefined : { y: [0, -5, 0] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <svg
          width={svgSize}
          height={Math.round(svgSize * 0.78)}
          viewBox="0 0 120 94"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Animated open book"
        >
          {/* Soft halo */}
          <ellipse cx="60" cy="52" rx="46" ry="30" fill={EDITORIAL_TOKENS.colors.surface} />

          {/* Floating apricot sparkles */}
          <motion.path
            d="M28 20L30 25L35 27L30 29L28 34L26 29L21 27L26 25L28 20Z"
            fill={EDITORIAL_TOKENS.colors.apricot}
            animate={
              prefersReduced
                ? undefined
                : { opacity: [0.35, 1, 0.35], scale: [0.85, 1.15, 0.85] }
            }
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "28px", originY: "27px" }}
          />
          <motion.circle
            cx="93"
            cy="24"
            r="3.2"
            fill={EDITORIAL_TOKENS.colors.accent}
            animate={
              prefersReduced
                ? undefined
                : { opacity: [0.3, 0.9, 0.3], y: [0, -3, 0] }
            }
            transition={{
              duration: 2.4,
              delay: 0.4,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />

          {/* Book outer cover */}
          <path
            d="M16 36C31 29 49 30 60 39C71 30 89 29 104 36V74C89 67 71 68 60 77C49 68 31 67 16 74V36Z"
            fill={EDITORIAL_TOKENS.colors.accent}
            stroke={EDITORIAL_TOKENS.colors.ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Left & right static pages */}
          <path
            d="M21 34C34 28 50 29 60 38V72C50 64 34 63 21 69V34Z"
            fill={EDITORIAL_TOKENS.colors.surfaceElevated}
            stroke={EDITORIAL_TOKENS.colors.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M99 34C86 28 70 29 60 38V72C70 64 86 63 99 69V34Z"
            fill={EDITORIAL_TOKENS.colors.surfaceElevated}
            stroke={EDITORIAL_TOKENS.colors.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Animated flipping page */}
          <motion.path
            d="M60 38C70 29 86 28 96 34V67C86 62 70 63 60 72V38Z"
            fill={EDITORIAL_TOKENS.colors.accentSoft}
            stroke={EDITORIAL_TOKENS.colors.ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
            style={{ originX: "60px", originY: "54px" }}
            animate={
              prefersReduced
                ? undefined
                : {
                    scaleX: [1, 0.08, -1, 0.08, 1],
                    opacity: [0.95, 0.7, 0.95, 0.7, 0.95],
                  }
            }
            transition={{
              duration: 2.2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />

          {/* Spine center line */}
          <path
            d="M60 38V74"
            stroke={EDITORIAL_TOKENS.colors.ink}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </MotionBox>

      <Flex minH="24px" align="center" justify="center">
        <AnimatePresence mode="wait">
          <MotionText
            key={activeMessage}
            initial={prefersReduced ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.25 }}
            fontFamily={EDITORIAL_TOKENS.fonts.serif}
            fontSize={compact ? "sm" : "md"}
            color={EDITORIAL_TOKENS.colors.inkMuted}
          >
            {activeMessage}
          </MotionText>
        </AnimatePresence>
      </Flex>
    </VStack>
  );
}

export default BookifyLoader;
