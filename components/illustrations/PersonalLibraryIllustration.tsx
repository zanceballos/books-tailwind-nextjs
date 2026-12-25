import React, { useId } from "react";
import { motion } from "framer-motion";
import { useHydratedReducedMotion } from "../motion/MotionPrimitives";

export interface PersonalLibraryIllustrationProps {
  /** Rendered width in pixels; height scales proportionally (280:216) */
  size?: number;
  className?: string;
  ariaLabel?: string;
}

const C = {
  ink: "#1E1622",
  inkMuted: "#6B606E",
  aubergine: "#2E2133",
  fig: "#8B5482",
  figDeep: "#6D3B63",
  figSoft: "var(--editorial-accent-soft)",
  sage: "#567060",
  sageLight: "#8AB59B",
  sageSoft: "var(--editorial-sage-soft)",
  slate: "#435970",
  apricot: "#E0A679",
  apricotDark: "#B87D52",
  apricotGlow: "#F7CBA2",
  apricotSoft: "#FAF0E9",
  mat: "var(--editorial-mat-1)",
  paper: "#FAF8F9",
  white: "#FFFFFF",
  border: "#D7CAD4",
} as const;

/**
 * Bespoke editorial still-life illustration for Chapter III:
 * "Shelves, daily goals, and margin notes that belong to you."
 *
 * Distinct from the Bookify Owl and Jawa AI character mascots, this layered
 * study vignette combines an arched bookshelf with trailing botanicals, a
 * gentle cloud-sync emblem, a weekly streak tracker card, an open margin-notes
 * journal with a fountain pen, and a portable JSON backup pill.
 */
export function PersonalLibraryIllustration({
  size = 256,
  className,
  ariaLabel = "Personal bookshelf, weekly reading streak tracker, open margin-notes journal, fountain pen, and cloud backup",
}: PersonalLibraryIllustrationProps) {
  const reduced = useHydratedReducedMotion();
  const uid = useId().replace(/:/g, "");
  const glowId = `sanctum-warm-glow-${uid}`;
  const height = Math.round(size * (216 / 280));

  return (
    <motion.div
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        lineHeight: 0,
      }}
      whileHover={reduced ? undefined : { scale: 1.025 }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
    >
      <svg
        width={size}
        height={height}
        viewBox="0 0 280 216"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={C.apricotGlow} stopOpacity="0.34" />
            <stop offset="65%" stopColor={C.apricot} stopOpacity="0.1" />
            <stop offset="100%" stopColor={C.apricot} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Architectural Arched Alcove Backdrop (distinct silhouette from circular halo) */}
        <path
          d="M42 194V94C42 46 84 14 140 14C196 14 238 46 238 94V194H42Z"
          fill={C.mat}
        />
        <path
          d="M56 194V98C56 58 92 28 140 28C188 28 224 58 224 98V194H56Z"
          fill={C.sageSoft}
          opacity="0.86"
        />
        {/* Soft warm reading-lamp wash inside arch */}
        <circle cx="96" cy="62" r="56" fill={`url(#${glowId})`} />

        {/* Ground / Desk Contact Shadow */}
        <ellipse
          cx="140"
          cy="196"
          rx="114"
          ry="8.5"
          fill={C.figSoft}
          opacity="0.7"
        />

        {/* Delicate Ambient Sparkles */}
        <motion.path
          d="M38 50L40.4 55.6L46 58L40.4 60.4L38 66L35.6 60.4L30 58L35.6 55.6L38 50Z"
          fill={C.apricot}
          animate={
            reduced
              ? undefined
              : { opacity: [0.45, 1, 0.45], scale: [0.9, 1.12, 0.9] }
          }
          transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
          style={{ originX: "38px", originY: "58px" }}
        />
        <circle cx="25" cy="112" r="2.6" fill={C.sageLight} opacity="0.72" />
        <circle cx="252" cy="82" r="2.4" fill={C.apricot} opacity="0.68" />

        {/* Floating Cloud-Sync Bookshelf Emblem (poised cleanly over the open shelf gap) */}
        <motion.g
          animate={reduced ? undefined : { y: [0, -3.2, 0] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
        >
          <path
            d="M158 45H190C195.2 45 199 41.3 199 36.6C199 32.4 195.8 29 191.6 28.4C190.4 22.4 185 18 178.4 18C172.6 18 167.8 21.4 165.9 26.2C165 25.9 164.1 25.8 163.1 25.8C157.6 25.8 153.2 30 153.2 35.3C153.2 40.5 154 45 158 45Z"
            fill={C.paper}
            stroke={C.ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Subtle sync chevrons inside cloud */}
          <path
            d="M170 35.5L173.8 31.8L177.6 35.5M173.8 31.8V39.5"
            stroke={C.sage}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M182.2 31.8V39.5M179.2 36.6L182.2 39.5L185.2 36.6"
            stroke={C.apricot}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Dotted sync beam descending into the open shelf space */}
          <path
            d="M176 49V66"
            stroke={C.sageLight}
            strokeWidth="1.6"
            strokeDasharray="2.5 3.5"
            strokeLinecap="round"
            opacity="0.88"
          />
        </motion.g>

        {/* === UPPER CURATED BOOKSHELF === */}
        <g>
          {/* Book 1: Tall Sage Hardcover */}
          <rect
            x="54"
            y="49"
            width="18"
            height="52"
            rx="3"
            fill={C.sage}
            stroke={C.ink}
            strokeWidth="2"
          />
          <path
            d="M58 58H68M58 92H68"
            stroke={C.apricotGlow}
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Book 2: Slim Cream Paperback */}
          <rect
            x="73"
            y="59"
            width="13"
            height="42"
            rx="2.5"
            fill={C.paper}
            stroke={C.ink}
            strokeWidth="2"
          />
          <rect x="74" y="68" width="11" height="5" fill={C.apricot} />

          {/* Book 3: Deep Slate Folio */}
          <rect
            x="87"
            y="44"
            width="21"
            height="57"
            rx="3"
            fill={C.slate}
            stroke={C.ink}
            strokeWidth="2"
          />
          <path
            d="M97.5 63L101.5 68.5L97.5 74L93.5 68.5L97.5 63Z"
            fill={C.apricot}
          />
          <path
            d="M92 91H103"
            stroke={C.paper}
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.72"
          />

          {/* Book 4: Warm Apricot Volume */}
          <rect
            x="109"
            y="57"
            width="16"
            height="44"
            rx="3"
            fill={C.apricot}
            stroke={C.ink}
            strokeWidth="2"
          />
          <rect x="110" y="65" width="14" height="5" fill={C.aubergine} />
          <path
            d="M113 91H121"
            stroke={C.ink}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Book 5: Leaning Fig Plum Edition resting cleanly against Book 4 */}
          <g transform="rotate(-14 138 102)">
            <rect
              x="138"
              y="57"
              width="16"
              height="46"
              rx="3"
              fill={C.fig}
              stroke={C.ink}
              strokeWidth="2"
            />
            <rect
              x="141"
              y="67"
              width="10"
              height="12"
              rx="1.5"
              fill={C.paper}
            />
            <path
              d="M143.5 71H148.5M143.5 75H147.5"
              stroke={C.figDeep}
              strokeWidth="1.3"
              strokeLinecap="round"
            />
          </g>

          {/* Small Ceramic Pot & Trailing Botanical Plant on Right Edge */}
          <path
            d="M194 79H220L216 101H198L194 79Z"
            fill={C.paper}
            stroke={C.ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M196 87H218"
            stroke={C.apricot}
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Upright botanical leaves */}
          <path
            d="M207 79C206 67 196 60 188 60C193 68 200 73 205 79Z"
            fill={C.sage}
            stroke={C.ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M207 79C209 65 219 57 228 57C223 66 216 72 209 79Z"
            fill={C.sageLight}
            stroke={C.ink}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M207 78C205 68 207 59 211 53C213 61 212 70 209 78Z"
            fill={C.sage}
            stroke={C.ink}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Trailing vine curling gracefully past the shelf ledge */}
          <path
            d="M216 81C227 83 233 93 231 105"
            stroke={C.sage}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <ellipse
            cx="229"
            cy="91"
            rx="4.4"
            ry="2.4"
            transform="rotate(-24 229 91)"
            fill={C.sageLight}
            stroke={C.ink}
            strokeWidth="1.3"
          />
          <ellipse
            cx="232"
            cy="103"
            rx="3.9"
            ry="2.2"
            transform="rotate(20 232 103)"
            fill={C.sage}
            stroke={C.ink}
            strokeWidth="1.3"
          />

          {/* Shelf Brackets (warm bronze so they remain legible in dark & light modes) */}
          <rect
            x="64"
            y="108"
            width="6"
            height="9"
            rx="2"
            fill={C.apricotDark}
            stroke={C.ink}
            strokeWidth="1.6"
          />
          <rect
            x="210"
            y="108"
            width="6"
            height="9"
            rx="2"
            fill={C.apricotDark}
            stroke={C.ink}
            strokeWidth="1.6"
          />

          {/* Shelf Ledge (rendered over book bases to seat tilted corner flush) */}
          <rect
            x="46"
            y="100"
            width="188"
            height="9"
            rx="4.5"
            fill={C.apricot}
            stroke={C.ink}
            strokeWidth="2"
          />
          <path
            d="M52 103H228"
            stroke={C.apricotGlow}
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.78"
          />
        </g>

        {/* === FLOATING WEEKLY READING STREAK CARD (mid-right) === */}
        <g>
          {/* Subtle card offset shadow */}
          <rect
            x="159"
            y="119"
            width="104"
            height="43"
            rx="11"
            fill={C.ink}
            opacity="0.22"
          />
          <rect
            x="156"
            y="115"
            width="104"
            height="43"
            rx="11"
            fill={C.paper}
            stroke={C.ink}
            strokeWidth="2"
          />

          {/* Card Top Label Strip */}
          <path
            d="M168 122C168 122 171.2 125.1 171.2 127.6C171.2 129.4 169.8 130.8 168 130.8C166.2 130.8 164.8 129.4 164.8 127.6C164.8 125.1 168 122 168 122Z"
            fill={C.apricot}
            stroke={C.ink}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M177 126.5H217"
            stroke={C.ink}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <rect
            x="225"
            y="122"
            width="25"
            height="9"
            rx="4.5"
            fill={C.sageSoft}
          />
          <path
            d="M230 126.5H245"
            stroke={C.sage}
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* 5 Weekly Session Nodes (unobstructed, evenly padded) */}
          {[0, 1, 2, 3, 4].map((idx) => {
            const cx = 170 + idx * 19;
            const cy = 144;
            const completed = idx < 3;
            const isToday = idx === 3;
            return (
              <g key={idx}>
                {isToday && (
                  <motion.circle
                    cx={cx}
                    cy={cy}
                    r="9.5"
                    fill={C.apricot}
                    opacity="0.32"
                    animate={
                      reduced
                        ? undefined
                        : {
                            scale: [0.92, 1.24, 0.92],
                            opacity: [0.22, 0.5, 0.22],
                          }
                    }
                    transition={{
                      duration: 2.2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    style={{ originX: `${cx}px`, originY: `${cy}px` }}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r="6.6"
                  fill={completed ? C.sage : isToday ? C.apricot : C.white}
                  stroke={completed || isToday ? C.ink : C.border}
                  strokeWidth="1.6"
                  strokeDasharray={!completed && !isToday ? "2.5 2" : undefined}
                />
                {completed && (
                  <path
                    d={`M${cx - 2.7} ${cy + 0.2}L${cx - 0.6} ${cy + 2.4}L${cx + 3.1} ${cy - 2.2}`}
                    stroke={C.white}
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {isToday && <circle cx={cx} cy={cy} r="2.2" fill={C.ink} />}
              </g>
            );
          })}
        </g>

        {/* === FOREGROUND OPEN MARGIN-NOTES JOURNAL (left-center) === */}
        <g>
          {/* Sage Index Flag Tab Peeking From Top Edge */}
          <path
            d="M42 126C42 123.8 43.8 122 46 122H59C61.2 122 63 123.8 63 126V135H42V126Z"
            fill={C.sageLight}
            stroke={C.ink}
            strokeWidth="1.8"
          />

          {/* Hardcover Outer Binding */}
          <path
            d="M20 139C41 131 67 132 84 143C101 132 127 131 148 139V188C127 180 101 181 84 191C67 181 41 180 20 188V139Z"
            fill={C.slate}
            stroke={C.ink}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* Cream Open Pages */}
          <path
            d="M25 135C44 127 68 128 84 139C100 128 124 127 143 135V181C124 173 100 174 84 185C68 174 44 173 25 181V135Z"
            fill={C.paper}
            stroke={C.ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Center Spine Fold */}
          <path d="M84 139V185" stroke={C.ink} strokeWidth="1.8" />

          {/* Left Page: Highlighted Passage + Apricot Margin Quote Bar */}
          <rect
            x="38"
            y="143"
            width="38"
            height="11"
            rx="3"
            fill={C.apricotSoft}
          />
          <rect
            x="32.5"
            y="143"
            width="3.2"
            height="24"
            rx="1.6"
            fill={C.apricot}
          />
          <path
            d="M41 147.5H73M41 153H69M41 160.5H71M41 166H62"
            stroke={C.inkMuted}
            strokeWidth="1.9"
            strokeLinecap="round"
          />

          {/* Right Page: Margin Notes & Bracketed Annotation */}
          <path
            d="M93 144H129M93 151.5H124M93 159H119M93 166.5H111"
            stroke={C.border}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Handwritten margin bracket & apricot note dot */}
          <path
            d="M131 143C134 143 135 145 135 148V154C135 157 134 159 131 159"
            stroke={C.figDeep}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="127" cy="166" r="2.8" fill={C.apricot} />

          {/* Hanging Ribbon Bookmark */}
          <path
            d="M79 182V202L84 197.5L89 202V182"
            fill={C.apricot}
            stroke={C.ink}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>

        {/* === EDITORIAL FOUNTAIN PEN RESTING ON JOURNAL EDGE === */}
        <g transform="rotate(-18 132 181)">
          {/* Pen Body (Warm Fig Plum for crisp contrast on both light & dark stages) */}
          <rect
            x="102"
            y="176"
            width="44"
            height="10.5"
            rx="5.25"
            fill={C.figDeep}
            stroke={C.ink}
            strokeWidth="1.9"
          />
          {/* Gold Cap Ring */}
          <rect
            x="112"
            y="176"
            width="5"
            height="10.5"
            fill={C.apricot}
            stroke={C.ink}
            strokeWidth="1.4"
          />
          {/* Gold Clip */}
          <path
            d="M105.5 179H113"
            stroke={C.apricotGlow}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Fountain Pen Nib */}
          <path
            d="M146 177.2L160 181.25L146 185.3V177.2Z"
            fill={C.apricotGlow}
            stroke={C.ink}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M149 181.25H158"
            stroke={C.ink}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </g>

        {/* === PORTABLE JSON BACKUP POCKET BADGE (bottom-right) === */}
        <g>
          <rect
            x="174"
            y="168"
            width="78"
            height="25"
            rx="12.5"
            fill={C.aubergine}
            stroke={C.apricot}
            strokeWidth="1.6"
          />
          <circle cx="188" cy="180.5" r="3.4" fill={C.sageLight} />
          <text
            x="220"
            y="184.5"
            textAnchor="middle"
            fill={C.apricotGlow}
            fontSize="10.5"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            letterSpacing="0.01em"
          >
            {"{ .json }"}
          </text>
        </g>
      </svg>
    </motion.div>
  );
}

export default PersonalLibraryIllustration;
