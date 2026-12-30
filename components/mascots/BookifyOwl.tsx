import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

export type BookifyOwlVariant = "emblem" | "reading";
export type BookifyOwlMood = "idle" | "searching" | "success" | "empty" | "error";

export interface BookifyOwlProps {
  variant?: BookifyOwlVariant;
  mood?: BookifyOwlMood;
  size?: number;
  className?: string;
  ariaLabel?: string;
}

const C = {
  ink: "#211A23",
  fig: "#6D3B63",
  figDark: "#572D4F",
  figDeep: "#261C29",
  figSoft: "var(--editorial-accent-soft)",
  surface: "var(--editorial-mat-1)",
  canvas: "#FAF8F9",
  apricot: "#E0A679",
  apricotSoft: "#FAF0E9",
  border: "#D7CAD4",
  white: "#FFFFFF",
};

/**
 * Hydration-safe wrapper around Framer Motion's useReducedMotion().
 */
function useHydratedReducedMotion(): boolean {
  const osReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return mounted && Boolean(osReduced);
}

/**
 * The JawaShelf Owl — calm, wise literary mascot in Warm Fig & Plum editorial line-art.
 * Supports:
 * - `variant="emblem"`: Compact mark for Sidebar logo & headers.
 * - `variant="reading"`: Full illustration perched on an open book for About, Auth, & empty shelves.
 */
export function BookifyOwl({
  variant = "reading",
  mood = "idle",
  size,
  className,
  ariaLabel = "JawaShelf Owl mascot",
}: BookifyOwlProps) {
  const reduced = useHydratedReducedMotion();
  const hoverAnim = reduced
    ? undefined
    : mood === "success"
    ? { y: -3, scale: 1.06 }
    : mood === "error"
    ? { rotate: 4, scale: 1.03 }
    : { rotate: -5, scale: 1.05 };

  if (variant === "emblem") {
    const dim = size ?? 36;
    return (
      <motion.span
        className={className}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          lineHeight: 0,
        }}
        whileHover={hoverAnim}
        transition={{ type: "spring", stiffness: 320, damping: 20 }}
      >
        <svg
          width={dim}
          height={dim}
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={ariaLabel}
        >
          {/* Rounded Fig Crest */}
          <rect
            x="2"
            y="2"
            width="44"
            height="44"
            rx="12"
            fill={C.fig}
          />
          {/* Subtle inner rim */}
          <rect
            x="4.5"
            y="4.5"
            width="39"
            height="39"
            rx="9.5"
            stroke="rgba(250, 248, 249, 0.16)"
            strokeWidth="1"
          />

          {/* Tiny apricot star */}
          <circle cx="37" cy="11" r="1.6" fill={C.apricot} />

          {/* Owl ear tufts */}
          <path
            d="M14.5 16L13 10.5L19 13.5Z"
            fill={C.figDeep}
            stroke={C.canvas}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M33.5 16L35 10.5L29 13.5Z"
            fill={C.figDeep}
            stroke={C.canvas}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />

          {/* Owl rounded body/head */}
          <path
            d="M13.5 23C13.5 15.8 18 12.2 24 12.2C30 12.2 34.5 15.8 34.5 23C34.5 29.2 30.8 33.4 24 33.4C17.2 33.4 13.5 29.2 13.5 23Z"
            fill={C.figDeep}
            stroke={C.canvas}
            strokeWidth="1.3"
          />

          {/* Facial discs */}
          <circle cx="19.5" cy="21" r="4.6" fill={C.canvas} />
          <circle cx="28.5" cy="21" r="4.6" fill={C.canvas} />

          {/* Blinking Eyes */}
          <motion.g
            style={{ originX: "24px", originY: "21px" }}
            animate={
              reduced
                ? undefined
                : { scaleY: [1, 1, 0.1, 1, 1] }
            }
            transition={{
              duration: 4.8,
              times: [0, 0.9, 0.94, 0.98, 1],
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <circle cx="19.8" cy="21" r="2.2" fill={C.ink} />
            <circle cx="28.2" cy="21" r="2.2" fill={C.ink} />
            <circle cx="20.6" cy="20.1" r="0.8" fill={C.apricot} />
            <circle cx="29" cy="20.1" r="0.8" fill={C.apricot} />
          </motion.g>

          {/* Warm Apricot Beak */}
          <path
            d="M24 22.8L26.2 25.6L24 27.2L21.8 25.6L24 22.8Z"
            fill={C.apricot}
          />

          {/* Miniature Open Book Perch */}
          <path
            d="M11 35.5C15.5 33.2 20.5 33.4 24 36C27.5 33.4 32.5 33.2 37 35.5V39.6C32.5 37.6 27.5 37.8 24 40C20.5 37.8 15.5 37.6 11 39.6V35.5Z"
            fill={C.canvas}
            stroke={C.ink}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M24 36V40" stroke={C.fig} strokeWidth="1.2" />
          {/* Little talons gripping the book */}
          <path
            d="M19.5 33.5V35.2M21 33.6V35.3M27 33.6V35.3M28.5 33.5V35.2"
            stroke={C.apricot}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </motion.span>
    );
  }

  // Full editorial "reading" illustration
  const width = size ?? 200;
  const height = Math.round(width * 0.86);

  return (
    <motion.div
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        lineHeight: 0,
      }}
      whileHover={reduced ? undefined : { rotate: -2, scale: 1.02 }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
    >
      <svg
        width={width}
        height={height}
        viewBox="0 0 240 206"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={ariaLabel}
      >
        {/* Soft Editorial Parchment Halo */}
        <ellipse cx="120" cy="112" rx="92" ry="74" fill={C.surface} />
        <ellipse
          cx="120"
          cy="176"
          rx="84"
          ry="11"
          fill={C.figSoft}
          opacity="0.85"
        />

        {/* Delicate literary celestial accents */}
        <path
          d="M46 58C43 52 46 44 52 42C47 45 47 52 51 56C54 59 59 59 63 57C58 63 49 63 46 58Z"
          fill={C.apricot}
          opacity="0.85"
        />
        <motion.path
          d="M188 44L190.2 49.8L196 52L190.2 54.2L188 60L185.8 54.2L180 52L185.8 49.8L188 44Z"
          fill={C.apricot}
          animate={
            reduced
              ? undefined
              : { opacity: [0.45, 1, 0.45], scale: [0.9, 1.12, 0.9] }
          }
          transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
          style={{ originX: "188px", originY: "52px" }}
        />
        <circle cx="174" cy="36" r="2.4" fill={C.fig} opacity="0.45" />
        <circle cx="64" cy="74" r="2.2" fill={C.fig} opacity="0.35" />

        {/* Stack of Editorial Hardcovers Base */}
        <rect
          x="52"
          y="154"
          width="136"
          height="20"
          rx="5"
          fill={C.fig}
          stroke={C.ink}
          strokeWidth="2.2"
        />
        <rect x="64" y="159" width="112" height="10" rx="2" fill={C.canvas} />
        <path
          d="M68 164H166"
          stroke={C.border}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Apricot Bookmark Ribbon */}
        <path
          d="M158 154V185L164 179.5L170 185V154H158Z"
          fill={C.apricot}
          stroke={C.ink}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Open Book Perched Beneath Owl */}
        <path
          d="M44 134C68 122 98 123 120 137C142 123 172 122 196 134V156C172 145 142 146 120 158C98 146 68 145 44 156V134Z"
          fill={C.white}
          stroke={C.ink}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Book Spine */}
        <path
          d="M120 137V158"
          stroke={C.ink}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Decorative Page Lines */}
        <path
          d="M60 137C74 133 90 134 106 140M60 144C74 140 90 141 106 147"
          stroke={C.border}
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M180 137C166 133 150 134 134 140M180 144C166 140 150 141 134 147"
          stroke={C.border}
          strokeWidth="1.7"
          strokeLinecap="round"
        />

        {/* Subtle Tail Feathers */}
        <path
          d="M110 128L120 141L130 128"
          fill={C.figDark}
          stroke={C.ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Owl Body */}
        <motion.g
          animate={reduced ? undefined : { y: [0, -1.8, 0] }}
          transition={{ duration: 4.4, repeat: Infinity, ease: "easeInOut" }}
        >
          {/* Ear Tufts */}
          <path
            d="M84 56L77 34L101 46Z"
            fill={C.fig}
            stroke={C.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M156 56L163 34L139 46Z"
            fill={C.fig}
            stroke={C.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* Main Plumage Silhouette */}
          <path
            d="M74 88C74 56 93 41 120 41C147 41 166 56 166 88C166 116 148 134 120 134C92 134 74 116 74 88Z"
            fill={C.fig}
            stroke={C.ink}
            strokeWidth="2.2"
          />

          {/* Folded Wings */}
          <path
            d="M75 84C65 95 66 116 80 124C84 113 85 98 83 85"
            fill={C.figDark}
            stroke={C.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M165 84C175 95 174 116 160 124C156 113 155 98 157 85"
            fill={C.figDark}
            stroke={C.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* Soft Parchment Chest with Editorial Scallops */}
          <path
            d="M93 99C93 90 105 86 120 86C135 86 147 90 147 99C147 118 136 131 120 131C104 131 93 118 93 99Z"
            fill={C.canvas}
            stroke={C.ink}
            strokeWidth="1.8"
          />
          <path
            d="M105 104C108 107 112 107 115 104M125 104C128 107 132 107 135 104M112 114C116 118 124 118 128 114"
            stroke={C.fig}
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.6"
          />

          {/* Facial Heart Disc */}
          <path
            d="M84 72C84 58 95 50 107 52C113 53 118 57 120 61C122 57 127 53 133 52C145 50 156 58 156 72C156 85 144 92 132 90C126 89 122 86 120 83C118 86 114 89 108 90C96 92 84 85 84 72Z"
            fill={C.canvas}
            stroke={C.ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Wire-rim editorial spectacles */}
          <circle
            cx="103"
            cy="72"
            r="13.5"
            stroke={C.apricot}
            strokeWidth="2"
            fill="rgba(250, 240, 233, 0.45)"
          />
          <circle
            cx="137"
            cy="72"
            r="13.5"
            stroke={C.apricot}
            strokeWidth="2"
            fill="rgba(250, 240, 233, 0.45)"
          />
          <path
            d="M116.5 72H123.5"
            stroke={C.apricot}
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Calm Blinking Eyes */}
          <motion.g
            style={{ originX: "120px", originY: "72px" }}
            animate={reduced ? undefined : { scaleY: [1, 1, 0.08, 1, 1] }}
            transition={{
              duration: 5.2,
              times: [0, 0.91, 0.945, 0.98, 1],
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <circle cx="103" cy="72" r="6.2" fill={C.ink} />
            <circle cx="137" cy="72" r="6.2" fill={C.ink} />
            <circle cx="105.4" cy="69.6" r="2.1" fill={C.white} />
            <circle cx="139.4" cy="69.6" r="2.1" fill={C.white} />
            <circle cx="100.8" cy="74.4" r="1.1" fill={C.apricot} />
            <circle cx="134.8" cy="74.4" r="1.1" fill={C.apricot} />
          </motion.g>

          {/* Warm Apricot Beak */}
          <path
            d="M120 77L126 84.5L120 89L114 84.5L120 77Z"
            fill={C.apricot}
            stroke={C.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Talons Perched on the Book Spine */}
          <path
            d="M104 132V139M108.5 133V140M131.5 133V140M136 132V139"
            stroke={C.apricot}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        </motion.g>
      </svg>
    </motion.div>
  );
}

export default BookifyOwl;
