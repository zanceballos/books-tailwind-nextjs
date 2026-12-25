import React, { useEffect, useState, type ReactNode } from "react";
import { Box, type BoxProps } from "@chakra-ui/react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Variants,
} from "framer-motion";

const MotionBox = motion(Box);

/**
 * Hydration-safe wrapper around Framer Motion's useReducedMotion().
 * Always returns `false` on SSR and initial hydration pass so server and client
 * trees stay 100% identical, then applies the user's OS preference after mount.
 */
export function useHydratedReducedMotion(): boolean {
  const prefersReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted && Boolean(prefersReduced);
}

export interface FadeInSectionProps extends BoxProps {
  children: ReactNode;
  delay?: number;
  yOffset?: number;
}

/**
 * Gentle upward fade when entering the viewport, respecting prefers-reduced-motion
 * without causing SSR/client hydration mismatches.
 */
export function FadeInSection({
  children,
  delay = 0,
  yOffset = 16,
  ...rest
}: FadeInSectionProps) {
  const reduced = useHydratedReducedMotion();

  return (
    <MotionBox
      initial={reduced ? false : { opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={
        reduced
          ? { duration: 0 }
          : {
              duration: 0.45,
              delay,
              ease: [0.22, 1, 0.36, 1],
            }
      }
      {...rest}
    >
      {children}
    </MotionBox>
  );
}

function buildStaggerContainerVariants(staggerDelay: number): Variants {
  return {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: staggerDelay,
        delayChildren: 0.04,
      },
    },
  };
}

const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.36,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

const springBookItemVariants: Variants = {
  hidden: { opacity: 0, y: 24, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 260,
      damping: 24,
    },
  },
};

export interface StaggerGridProps extends BoxProps {
  children: ReactNode;
  /** Time between each child reveal in seconds (default 0.05) */
  staggerDelay?: number;
  /** Animate immediately on mount (ideal for async search/curation reveals) instead of waiting for whileInView */
  immediate?: boolean;
  /** Enable Framer Motion layout transitions */
  enableLayout?: boolean;
}

/**
 * Staggered reveal container for category pills, grids, and curated shelves.
 */
export function StaggerGrid({
  children,
  staggerDelay = 0.05,
  immediate = false,
  enableLayout = false,
  ...rest
}: StaggerGridProps) {
  const reduced = useHydratedReducedMotion();
  const variants = buildStaggerContainerVariants(reduced ? 0 : staggerDelay);

  if (immediate) {
    return (
      <MotionBox
        layout={enableLayout && !reduced}
        variants={variants}
        initial={reduced ? false : "hidden"}
        animate="visible"
        {...rest}
      >
        {children}
      </MotionBox>
    );
  }

  return (
    <MotionBox
      layout={enableLayout && !reduced}
      variants={variants}
      initial={reduced ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.08 }}
      {...rest}
    >
      {children}
    </MotionBox>
  );
}

export interface StaggerItemProps extends BoxProps {
  children: ReactNode;
  /** Uses spring book-deal reveal (y: 24->0, scale: 0.95->1, stiffness 260, damping 24) */
  springReveal?: boolean;
  /** Subtle upward hover lift (y: -6) */
  hoverLift?: boolean;
  /** Enable Framer Motion layout transitions */
  enableLayout?: boolean;
}

export function StaggerItem({
  children,
  springReveal = false,
  hoverLift = false,
  enableLayout = false,
  ...rest
}: StaggerItemProps) {
  const reduced = useHydratedReducedMotion();

  return (
    <MotionBox
      layout={enableLayout && !reduced}
      variants={
        reduced
          ? undefined
          : springReveal
          ? springBookItemVariants
          : staggerItemVariants
      }
      whileHover={
        hoverLift && !reduced
          ? {
              y: -6,
              transition: { type: "spring", stiffness: 320, damping: 22 },
            }
          : undefined
      }
      {...rest}
    >
      {children}
    </MotionBox>
  );
}

export interface FloatingIllustrationProps extends BoxProps {
  children: ReactNode;
  amplitude?: number;
  duration?: number;
}

/**
 * Subtle, slow breathing float loop for hero, empty-state, and modal illustrations.
 */
export function FloatingIllustration({
  children,
  amplitude = 6,
  duration = 5,
  ...rest
}: FloatingIllustrationProps) {
  const reduced = useHydratedReducedMotion();

  return (
    <MotionBox
      display="inline-flex"
      justifyContent="center"
      animate={reduced ? { y: 0 } : { y: [0, -amplitude, 0] }}
      transition={
        reduced
          ? { duration: 0 }
          : {
              duration,
              repeat: Infinity,
              ease: "easeInOut",
            }
      }
      {...rest}
    >
      {children}
    </MotionBox>
  );
}

/**
 * Smooth AnimatePresence wrapper for switching tab views or conditional cards.
 */
export function TabContentTransition({
  activeKey,
  children,
}: {
  activeKey: string | number;
  children: ReactNode;
}) {
  const reduced = useHydratedReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <MotionBox
        key={activeKey}
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduced ? undefined : { opacity: 0, y: -6 }}
        transition={{ duration: reduced ? 0 : 0.22, ease: "easeOut" }}
      >
        {children}
      </MotionBox>
    </AnimatePresence>
  );
}
