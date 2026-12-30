import React, { useEffect, useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

export type JawaMood =
  | "idle"
  | "searching"
  | "excited"
  | "success"
  | "confused"
  | "empty"
  | "error"
  | "rate_limited";

export interface JawaMascotProps {
  mood?: JawaMood;
  size?: number;
  /** Shows the editorial "Uttini!" speech badge (defaults to true when mood="excited") */
  showBadge?: boolean;
  className?: string;
  ariaLabel?: string;
}

const C = {
  ink: "#1E1622",
  aubergine: "#2E2133",
  aubergineBorder: "#4A3752",
  hoodShadow: "#110B14",
  fig: "#8B5482",
  figDark: "#6A3B62",
  figDeep: "#4A2744",
  figSoft: "#F2E6EF",
  apricot: "#E0A679",
  apricotGlow: "#F7CBA2",
  apricotSoft: "#FAF0E9",
  apricotInk: "#8F5630",
  leather: "#6E4432",
  leatherLight: "#8E5A42",
  canvas: "#FAF8F9",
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
 * The Jawa — JawaShelf's playful, clever AI helper mascot in Deep Aubergine & Fig cloak,
 * diagonal leather bandolier, glowing Warm Apricot Gold eyes, and a glowing mini-book.
 */
export function JawaMascot({
  mood = "idle",
  size = 136,
  showBadge,
  className,
  ariaLabel = `Jawa AI mascot (${mood})`,
}: JawaMascotProps) {
  const reduced = useHydratedReducedMotion();
  const uid = useId().replace(/:/g, "");
  const eyeGlowId = `jawa-eye-glow-${uid}`;
  const bookGlowId = `jawa-book-glow-${uid}`;

  const renderUttiniBadge =
    showBadge ?? (mood === "excited" || mood === "rate_limited");
  const isPuzzled = mood === "confused" || mood === "empty";
  const isErrorLike = mood === "error" || mood === "rate_limited";

  const bodyAnimation = reduced
    ? undefined
    : mood === "searching"
    ? { y: [0, -5, 0], rotate: [2, 5, 2] }
    : mood === "excited"
    ? { y: [0, -7, 0], rotate: [-1.5, 1.5, -1.5] }
    : mood === "success"
    ? { y: [0, -4, 0], scale: [1, 1.02, 1] }
    : mood === "empty"
    ? { rotate: [-6, 6, -4, 4, 0], y: [0, -1, 0] }
    : mood === "error"
    ? { rotate: [-5, 2, -5], y: [0, -2, 0] }
    : mood === "rate_limited"
    ? { y: [0, 3, 0], rotate: [-3, -1, -3] }
    : mood === "confused"
    ? { rotate: [-7, -4, -7], y: [0, -2, 0] }
    : { y: [0, -3, 0] };

  const bodyTransition =
    mood === "searching"
      ? { duration: 1.5, repeat: Infinity, ease: "easeInOut" as const }
      : mood === "excited"
      ? { duration: 1.2, repeat: Infinity, ease: "easeInOut" as const }
      : mood === "success"
      ? { duration: 2.0, repeat: Infinity, ease: "easeInOut" as const }
      : mood === "empty"
      ? { duration: 2.8, repeat: Infinity, ease: "easeInOut" as const }
      : mood === "error"
      ? { duration: 2.2, repeat: Infinity, ease: "easeInOut" as const }
      : mood === "rate_limited"
      ? { duration: 3.0, repeat: Infinity, ease: "easeInOut" as const }
      : mood === "confused"
      ? { duration: 3.2, repeat: Infinity, ease: "easeInOut" as const }
      : { duration: 3.4, repeat: Infinity, ease: "easeInOut" as const };

  return (
    <motion.div
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        lineHeight: 0,
      }}
      whileHover={reduced ? undefined : { scale: 1.04 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 180 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <radialGradient id={eyeGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={C.apricotGlow} stopOpacity="1" />
            <stop offset="65%" stopColor={C.apricot} stopOpacity="0.85" />
            <stop offset="100%" stopColor={C.apricot} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={bookGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={C.apricotGlow} stopOpacity="0.7" />
            <stop offset="100%" stopColor={C.apricot} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ground Shadow */}
        <ellipse
          cx="90"
          cy="164"
          rx={mood === "excited" ? "38" : "44"}
          ry="8"
          fill={C.aubergine}
          opacity="0.16"
        />

        {/* Mood Accent: Searching Floating Sparkles & Mini-Page */}
        {mood === "searching" && (
          <g>
            <motion.path
              d="M32 54L34.5 60.5L41 63L34.5 65.5L32 72L29.5 65.5L23 63L29.5 60.5L32 54Z"
              fill={C.apricot}
              animate={
                reduced
                  ? undefined
                  : { opacity: [0.35, 1, 0.35], y: [0, -5, 0], scale: [0.85, 1.15, 0.85] }
              }
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
              style={{ originX: "32px", originY: "63px" }}
            />
            <motion.g
              animate={
                reduced
                  ? undefined
                  : { y: [0, -7, 0], rotate: [-8, 6, -8], opacity: [0.7, 1, 0.7] }
              }
              transition={{ duration: 2.1, repeat: Infinity, ease: "easeInOut" }}
              style={{ originX: "148px", originY: "52px" }}
            >
              <rect
                x="139"
                y="42"
                width="18"
                height="22"
                rx="3"
                fill={C.canvas}
                stroke={C.ink}
                strokeWidth="1.6"
              />
              <path
                d="M143 49H153M143 54H151M143 59H149"
                stroke={C.fig}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </motion.g>
          </g>
        )}

        {/* Mood Accent: Excited "Uttini!" Speech Bubble Badge */}
        {renderUttiniBadge && (
          <motion.g
            animate={
              reduced ? undefined : { y: [0, -4, 0], scale: [0.98, 1.03, 0.98] }
            }
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "142px", originY: "30px" }}
          >
            <rect
              x="108"
              y="12"
              width="64"
              height="26"
              rx="13"
              fill={C.apricot}
              stroke={C.ink}
              strokeWidth="1.8"
            />
            <path
              d="M119 37L112 45L127 38Z"
              fill={C.apricot}
              stroke={C.ink}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M118 36.5H127.5" stroke={C.apricot} strokeWidth="2.4" />
            <text
              x="140"
              y="29"
              textAnchor="middle"
              fill={C.ink}
              fontSize="11.5"
              fontWeight="800"
              fontFamily="'Plus Jakarta Sans', sans-serif"
              letterSpacing="0.02em"
            >
              Uttini!
            </text>
          </motion.g>
        )}

        {/* Mood Accent: Confused / Empty Question Mark & Spark */}
        {isPuzzled && (
          <motion.g
            animate={
              reduced ? undefined : { y: [0, -5, 0], rotate: [-6, 6, -6] }
            }
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "144px", originY: "42px" }}
          >
            <circle
              cx="144"
              cy="40"
              r="15"
              fill={C.figSoft}
              stroke={C.ink}
              strokeWidth="1.8"
            />
            <text
              x="144"
              y="46"
              textAnchor="middle"
              fill={C.fig}
              fontSize="18"
              fontWeight="800"
              fontFamily="'Fraunces', Georgia, serif"
            >
              ?
            </text>
            <path
              d="M36 48L38 53L43 55L38 57L36 62L34 57L29 55L34 53L36 48Z"
              fill={C.apricot}
            />
          </motion.g>
        )}

        {/* Mood Accent: Error / Rate-Limit Alert Emblem */}
        {isErrorLike && (
          <motion.g
            animate={
              reduced
                ? undefined
                : mood === "rate_limited"
                ? { opacity: [0.65, 1, 0.65], y: [0, -3, 0] }
                : { scale: [0.95, 1.06, 0.95] }
            }
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "38px", originY: "42px" }}
          >
            <circle
              cx="38"
              cy="42"
              r="14"
              fill={mood === "rate_limited" ? C.apricotSoft : C.figSoft}
              stroke={C.ink}
              strokeWidth="1.8"
            />
            <text
              x="38"
              y="48"
              textAnchor="middle"
              fill={mood === "rate_limited" ? C.apricotInk : C.fig}
              fontSize="17"
              fontWeight="800"
              fontFamily="'Plus Jakarta Sans', sans-serif"
            >
              {mood === "rate_limited" ? "⏳" : "!"}
            </text>
          </motion.g>
        )}

        {/* Mood Accent: Success Sparkle & Subtle Check Badge */}
        {mood === "success" && (
          <motion.g
            animate={
              reduced ? undefined : { scale: [0.94, 1.06, 0.94], y: [0, -3, 0] }
            }
            transition={{ duration: 2.1, repeat: Infinity, ease: "easeInOut" }}
            style={{ originX: "144px", originY: "38px" }}
          >
            <circle
              cx="144"
              cy="38"
              r="13"
              fill={C.apricot}
              stroke={C.ink}
              strokeWidth="1.8"
            />
            <path
              d="M138.5 38.5L142.2 42.2L149.8 34.5"
              stroke={C.ink}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </motion.g>
        )}

        {/* Animated Jawa Character Body */}
        <motion.g
          animate={bodyAnimation}
          transition={bodyTransition}
          style={{ originX: "90px", originY: "110px" }}
        >
          {/* Little Boots */}
          <ellipse cx="73" cy="156" rx="11" ry="6.5" fill={C.ink} />
          <ellipse cx="107" cy="156" rx="11" ry="6.5" fill={C.ink} />

          {/* Main Cloak Silhouette (Deep Aubergine & Fig) */}
          <path
            d="M52 152C53 118 59 95 66 83H114C121 95 127 118 128 152C116 157 64 157 52 152Z"
            fill={C.aubergine}
            stroke={C.ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Warm Fig Cloak Fold Highlights */}
          <path
            d="M66 94C62 114 60 134 61 151M114 94C118 114 120 134 119 151"
            stroke={C.fig}
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M52 146C70 151 110 151 128 146"
            stroke={C.fig}
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Diagonal Leather Bandolier Strap */}
          <path
            d="M64 90L121 139L114 147L57 98Z"
            fill={C.leather}
            stroke={C.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Bandolier Pouches & Brass Buckles */}
          <rect
            x="70"
            y="101"
            width="12"
            height="10"
            rx="2.5"
            transform="rotate(40 70 101)"
            fill={C.leatherLight}
            stroke={C.ink}
            strokeWidth="1.4"
          />
          <rect
            x="86"
            y="114"
            width="13"
            height="10"
            rx="2.5"
            transform="rotate(40 86 114)"
            fill={C.apricot}
            stroke={C.ink}
            strokeWidth="1.4"
          />
          <rect
            x="102"
            y="128"
            width="11"
            height="9"
            rx="2.5"
            transform="rotate(40 102 128)"
            fill={C.leatherLight}
            stroke={C.ink}
            strokeWidth="1.4"
          />

          {/* Pointed Jawa Hood */}
          <path
            d="M54 91C50 67 60 40 87 30C92 28 98 28 102 31C121 41 130 67 126 91C114 97 66 97 54 91Z"
            fill={C.figDark}
            stroke={C.ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Hood Rim / Drape */}
          <path
            d="M57 88C67 96 113 96 123 88"
            stroke={C.fig}
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Deep Shadowed Hood Opening */}
          <ellipse
            cx="90"
            cy="70"
            rx="25"
            ry="22"
            fill={C.hoodShadow}
            stroke={C.ink}
            strokeWidth="2"
          />

          {/* Iconic Glowing Warm Apricot Gold Eyes */}
          <motion.g
            animate={
              reduced
                ? undefined
                : mood === "searching"
                ? { x: [-4, 5, -4] }
                : mood === "idle"
                ? { scaleY: [1, 1, 0.12, 1, 1] }
                : undefined
            }
            transition={
              mood === "searching"
                ? { duration: 1.6, repeat: Infinity, ease: "easeInOut" }
                : {
                    duration: 4.6,
                    times: [0, 0.9, 0.94, 0.98, 1],
                    repeat: Infinity,
                    ease: "easeInOut",
                  }
            }
            style={{ originX: "90px", originY: "71px" }}
          >
            {/* Outer warm glow halos */}
            <motion.circle
              cx="79"
              cy="71"
              r={mood === "confused" ? 11.5 : 10}
              fill={`url(#${eyeGlowId})`}
              animate={
                reduced ? undefined : { opacity: [0.65, 1, 0.65] }
              }
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.circle
              cx="101"
              cy="71"
              r={mood === "confused" ? 8.5 : 10}
              fill={`url(#${eyeGlowId})`}
              animate={
                reduced ? undefined : { opacity: [0.65, 1, 0.65] }
              }
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            />

            {/* Crisp Glowing Eye Cores */}
            <circle
              cx="79"
              cy="71"
              r={mood === "confused" ? 5.8 : 5}
              fill={C.apricot}
            />
            <circle
              cx="101"
              cy="71"
              r={mood === "confused" ? 3.9 : 5}
              fill={C.apricot}
            />
            <circle cx="80.2" cy="69.8" r="2.2" fill={C.apricotGlow} />
            <circle cx="102.2" cy="69.8" r="1.9" fill={C.apricotGlow} />
          </motion.g>

          {/* Sleeves & Glowing Mini-Book */}
          {mood === "excited" ? (
            <g>
              {/* Raised sleeves holding an open glowing book overhead */}
              <path
                d="M58 106C44 96 42 78 51 67L62 74C57 83 59 92 68 99Z"
                fill={C.aubergine}
                stroke={C.ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M122 106C136 96 138 78 129 67L118 74C123 83 121 92 112 99Z"
                fill={C.aubergine}
                stroke={C.ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {/* Tiny gloved hands */}
              <circle cx="53" cy="68" r="5.5" fill={C.leather} stroke={C.ink} strokeWidth="1.6" />
              <circle cx="127" cy="68" r="5.5" fill={C.leather} stroke={C.ink} strokeWidth="1.6" />

              {/* Glowing mini-book held joyfully on the side */}
              <circle cx="48" cy="54" r="18" fill={`url(#${bookGlowId})`} />
              <path
                d="M35 51C40 48 46 49 49 52C52 49 58 48 63 51V63C58 60 52 61 49 64C46 61 40 60 35 63V51Z"
                fill={C.canvas}
                stroke={C.ink}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path d="M49 52V64" stroke={C.fig} strokeWidth="1.6" />
            </g>
          ) : (
            <g>
              {/* Left & right cloak sleeves */}
              <path
                d="M60 100C46 109 45 125 56 132L66 125C62 119 63 112 68 106Z"
                fill={C.aubergine}
                stroke={C.ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d="M120 100C134 109 135 125 124 132L114 125C118 119 117 112 112 106Z"
                fill={C.aubergine}
                stroke={C.ink}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />

              {/* Warm glowing mini-book / lantern-lit tome in hands */}
              <circle cx="129" cy="120" r="22" fill={`url(#${bookGlowId})`} />
              <g transform="rotate(-10 128 122)">
                <rect
                  x="114"
                  y="110"
                  width="26"
                  height="21"
                  rx="3.5"
                  fill={C.fig}
                  stroke={C.ink}
                  strokeWidth="1.8"
                />
                <rect
                  x="118"
                  y="113"
                  width="19"
                  height="15"
                  rx="1.5"
                  fill={C.canvas}
                />
                <path
                  d="M127.5 113V128"
                  stroke={C.apricot}
                  strokeWidth="1.6"
                />
                <path
                  d="M121 118H125M121 122H125M130 118H134M130 122H134"
                  stroke={C.fig}
                  strokeWidth="1.3"
                  strokeLinecap="round"
                />
              </g>
              {/* Tiny gloved hands */}
              <circle cx="60" cy="128" r="5.5" fill={C.leather} stroke={C.ink} strokeWidth="1.6" />
              <circle cx="118" cy="127" r="5.5" fill={C.leather} stroke={C.ink} strokeWidth="1.6" />
              {mood === "success" && (
                <motion.g
                  animate={reduced ? undefined : { y: [0, -3, 0], rotate: [-6, 6, -6] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                  style={{ originX: "54px", originY: "118px" }}
                >
                  <path
                    d="M54 121V114C54 111.5 56 110 57.5 110C59 110 59.5 112 59.5 114V119H62.5C64 119 65 120.2 64.6 121.8L63.5 126H54V121Z"
                    fill={C.apricot}
                    stroke={C.ink}
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </motion.g>
              )}
            </g>
          )}
        </motion.g>
      </svg>
    </motion.div>
  );
}

export default JawaMascot;
