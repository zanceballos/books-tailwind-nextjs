import React from "react";

export interface IllustrationProps {
  className?: string;
  width?: number | string;
  height?: number | string;
  "aria-label"?: string;
}

const C = {
  bg: "var(--editorial-mat-1)",
  bgSoft: "var(--editorial-surface)",
  card: "#FAF8F9",
  border: "var(--editorial-border)",
  ink: "#211A23",
  muted: "#6B606E",
  plum: "#6D3B63",
  plumDark: "#572D4F",
  plumTint: "var(--editorial-accent-soft)",
  apricot: "#E0A679",
  apricotSoft: "var(--editorial-apricot-soft)",
  sage: "#567060",
  sageSoft: "var(--editorial-sage-soft)",
  slate: "#435970",
} as const;

/**
 * 1. Reading Sanctuary: Cozy armchair, warm floor lamp, steaming tea, plant, and books.
 * Used on About (Section 1: The Story) and Auth pages.
 */
export function ReadingSanctuaryIllustration({
  width = 280,
  height = 220,
  className,
  "aria-label": ariaLabel = "Cozy reading nook with books and warm lamp",
}: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 320 250"
      width={width}
      height={height}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={ariaLabel}
    >
      {/* Arched lilac-stone window backdrop */}
      <path
        d="M52 216V116C52 56.35 100.35 14 160 14C219.65 14 268 56.35 268 116V216H52Z"
        fill={C.bg}
      />
      <path
        d="M72 216V122C72 73 111.4 34 160 34C208.6 34 248 73 248 122V216H72Z"
        fill={C.plumTint}
        opacity="0.65"
      />

      {/* Warm lamp glow */}
      <circle cx="232" cy="84" r="34" fill={C.apricotSoft} />
      <circle cx="232" cy="84" r="18" fill={C.apricot} opacity="0.22" />

      {/* Floor lamp */}
      <path
        d="M232 94V214"
        stroke={C.ink}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M214 214H250"
        stroke={C.ink}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M212 94L221 66H243L252 94H212Z"
        fill={C.apricot}
        stroke={C.ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Botanical plant in ceramic pot */}
      <path
        d="M74 182H106L101 214H79L74 182Z"
        fill={C.card}
        stroke={C.ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M90 182C90 162 76 150 66 144C76 144 88 152 90 166C93 148 106 138 116 136C108 148 100 162 94 182"
        fill={C.sage}
      />
      <path
        d="M90 182V146"
        stroke={C.ink}
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Cozy armchair */}
      <rect
        x="116"
        y="112"
        width="88"
        height="72"
        rx="24"
        fill={C.plum}
        stroke={C.ink}
        strokeWidth="2.2"
      />
      {/* Cushion highlight */}
      <rect
        x="130"
        y="148"
        width="60"
        height="30"
        rx="12"
        fill={C.card}
        stroke={C.ink}
        strokeWidth="2"
      />
      {/* Armrests */}
      <rect
        x="104"
        y="144"
        width="22"
        height="48"
        rx="11"
        fill={C.plumDark}
        stroke={C.ink}
        strokeWidth="2.2"
      />
      <rect
        x="194"
        y="144"
        width="22"
        height="48"
        rx="11"
        fill={C.plumDark}
        stroke={C.ink}
        strokeWidth="2.2"
      />
      {/* Chair legs */}
      <path
        d="M122 192L116 214M198 192L204 214"
        stroke={C.ink}
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Open book resting on cushion */}
      <path
        d="M140 148C148 144 156 145 160 150C164 145 172 144 180 148V168C172 165 164 166 160 170C156 166 148 165 140 168V148Z"
        fill={C.apricotSoft}
        stroke={C.ink}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M160 150V170" stroke={C.ink} strokeWidth="1.6" />
      <path
        d="M160 166L156 177L160 174L164 177L160 166Z"
        fill={C.apricot}
      />

      {/* Side stack of books + steaming mug */}
      <rect
        x="220"
        y="198"
        width="46"
        height="14"
        rx="3"
        fill={C.slate}
        stroke={C.ink}
        strokeWidth="1.8"
      />
      <rect
        x="225"
        y="184"
        width="40"
        height="14"
        rx="3"
        fill={C.apricot}
        stroke={C.ink}
        strokeWidth="1.8"
      />
      {/* Mug */}
      <rect
        x="236"
        y="168"
        width="18"
        height="16"
        rx="4"
        fill={C.card}
        stroke={C.ink}
        strokeWidth="1.8"
      />
      <path
        d="M254 172H257C259.5 172 260.5 174 260.5 176C260.5 178 259.5 180 257 180H254"
        stroke={C.ink}
        strokeWidth="1.8"
      />
      <path
        d="M242 162C242 158 245 158 245 154M248 163C248 159 251 159 251 155"
        stroke={C.muted}
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Subtle floor line & decorative stars */}
      <path
        d="M36 216H284"
        stroke={C.ink}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M102 68L104.5 73.5L110 76L104.5 78.5L102 84L99.5 78.5L94 76L99.5 73.5L102 68Z"
        fill={C.apricot}
      />
      <circle cx="176" cy="60" r="3" fill={C.plum} opacity="0.5" />
    </svg>
  );
}

/**
 * 2. Jawa AI + Google Books Discovery: Illuminated open book radiating mood constellations.
 * Used on About (Section 2) and Jawa AI discovery prompts.
 */
export function JawaDiscoveryIllustration({
  width = 280,
  height = 220,
  className,
  "aria-label": ariaLabel = "Open book radiating curated mood constellations",
}: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 320 250"
      width={width}
      height={height}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={ariaLabel}
    >
      {/* Soft organic backdrop */}
      <circle cx="160" cy="126" r="96" fill={C.bg} />
      <circle cx="160" cy="126" r="68" fill={C.plumTint} opacity="0.7" />

      {/* Constellation dotted arc */}
      <path
        d="M84 120C96 66 138 44 182 52C220 59 246 86 250 122"
        stroke={C.plum}
        strokeWidth="1.6"
        strokeDasharray="4 6"
        strokeLinecap="round"
      />

      {/* Floating curated book cards */}
      <g transform="rotate(-8 92 92)">
        <rect
          x="64"
          y="64"
          width="44"
          height="58"
          rx="6"
          fill={C.card}
          stroke={C.ink}
          strokeWidth="2"
        />
        <rect x="64" y="64" width="10" height="58" rx="2" fill={C.plum} />
        <path d="M80 82H98M80 90H94" stroke={C.muted} strokeWidth="2" strokeLinecap="round" />
      </g>

      <g transform="rotate(7 234 94)">
        <rect
          x="212"
          y="66"
          width="44"
          height="58"
          rx="6"
          fill={C.card}
          stroke={C.ink}
          strokeWidth="2"
        />
        <rect x="212" y="66" width="10" height="58" rx="2" fill={C.sage} />
        <path d="M228 84H246M228 92H242" stroke={C.muted} strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Center glowing sparkle */}
      <path
        d="M160 44L165 59L180 64L165 69L160 84L155 69L140 64L155 59L160 44Z"
        fill={C.apricot}
        stroke={C.ink}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M130 96L132.5 101.5L138 104L132.5 106.5L130 112L127.5 106.5L122 104L127.5 101.5L130 96Z"
        fill={C.plum}
      />
      <circle cx="192" cy="96" r="3.5" fill={C.apricot} />

      {/* Hero open book */}
      <path
        d="M78 152C104 140 138 142 160 156C182 142 216 140 242 152V202C216 190 182 192 160 206C138 192 104 190 78 202V152Z"
        fill={C.card}
        stroke={C.ink}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Book cover lip */}
      <path
        d="M72 158V208C100 197 136 199 160 212C184 199 220 197 248 208V158"
        stroke={C.plum}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M160 156V206" stroke={C.ink} strokeWidth="2" />
      {/* Printed lines */}
      <path
        d="M96 166H142M96 176H138M96 186H130M178 166H224M178 176H220M178 186H210"
        stroke={C.border}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Ribbon bookmark */}
      <path
        d="M196 196V224L204 217L212 224V198"
        fill={C.apricot}
        stroke={C.ink}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 3. Reading Rhythm: Weekly calendar tracker, apricot streak dots, pen, and notebook.
 * Used on About (Section 3) and Reading Schedule / Notes empty states.
 */
export function ReadingRhythmIllustration({
  width = 280,
  height = 220,
  className,
  "aria-label": ariaLabel = "Weekly reading tracker calendar and notebook",
}: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 320 250"
      width={width}
      height={height}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={ariaLabel}
    >
      <rect x="44" y="34" width="232" height="178" rx="34" fill={C.bg} />

      {/* Weekly tracker card */}
      <rect
        x="68"
        y="56"
        width="184"
        height="112"
        rx="16"
        fill={C.card}
        stroke={C.ink}
        strokeWidth="2.2"
      />
      <path
        d="M68 88H252"
        stroke={C.border}
        strokeWidth="2"
      />
      <circle cx="88" cy="72" r="4" fill={C.plum} />
      <path d="M100 72H166" stroke={C.ink} strokeWidth="2.4" strokeLinecap="round" />

      {/* 5 day pills inside calendar */}
      {[0, 1, 2, 3, 4].map((idx) => {
        const x = 84 + idx * 32;
        const checked = idx < 3;
        const isToday = idx === 3;
        return (
          <g key={idx}>
            <rect
              x={x}
              y="102"
              width="24"
              height="48"
              rx="12"
              fill={checked ? C.plum : isToday ? C.apricotSoft : C.bgSoft}
              stroke={isToday ? C.apricot : "none"}
              strokeWidth="1.6"
            />
            {checked ? (
              <path
                d={`M${x + 7} 127L${x + 11} 131L${x + 17} 123`}
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <circle
                cx={x + 12}
                cy="127"
                r="3.5"
                fill={isToday ? C.apricot : C.muted}
                opacity={isToday ? 1 : 0.45}
              />
            )}
          </g>
        );
      })}

      {/* Overlapping quote journal card */}
      <rect
        x="104"
        y="148"
        width="156"
        height="58"
        rx="12"
        fill={C.plumTint}
        stroke={C.ink}
        strokeWidth="2"
      />
      <rect x="114" y="160" width="4" height="34" rx="2" fill={C.apricot} />
      <path
        d="M128 168H236M128 179H218M128 190H186"
        stroke={C.ink}
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.72"
      />

      {/* Decorative apricot sparkle */}
      <path
        d="M258 44L261 51L268 54L261 57L258 64L255 57L248 54L255 51L258 44Z"
        fill={C.apricot}
      />
    </svg>
  );
}

/**
 * 4. Empty Bookshelf: Minimalist shelf with two leaning volumes and a botanical sprout.
 * Used for empty Bookshelves, Currently Reading, and Favourites states.
 */
export function EmptyShelfIllustration({
  width = 220,
  height = 170,
  className,
  "aria-label": ariaLabel = "Warm empty bookshelf awaiting books",
}: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 260 190"
      width={width}
      height={height}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={ariaLabel}
    >
      <ellipse cx="130" cy="100" rx="92" ry="72" fill={C.bg} />

      {/* Upright plum book */}
      <rect
        x="68"
        y="58"
        width="24"
        height="84"
        rx="4"
        fill={C.plum}
        stroke={C.ink}
        strokeWidth="2"
      />
      <path d="M74 72H86M74 128H86" stroke={C.apricot} strokeWidth="2" strokeLinecap="round" />

      {/* Leaning slate book */}
      <g transform="rotate(14 108 100)">
        <rect
          x="96"
          y="64"
          width="22"
          height="78"
          rx="4"
          fill={C.card}
          stroke={C.ink}
          strokeWidth="2"
        />
        <rect x="96" y="76" width="22" height="8" fill={C.apricot} />
      </g>

      {/* Open space ghost dotted outline inviting next book */}
      <rect
        x="138"
        y="68"
        width="34"
        height="74"
        rx="6"
        fill={C.card}
        fillOpacity="0.65"
        stroke={C.plum}
        strokeWidth="1.8"
        strokeDasharray="5 5"
      />
      <path
        d="M155 98V112M148 105H162"
        stroke={C.plum}
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Tiny botanical pot on right */}
      <path
        d="M186 118H210L206 142H190L186 118Z"
        fill={C.apricotSoft}
        stroke={C.ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M198 118C198 104 188 96 181 94C188 94 196 99 198 108C200 98 209 92 216 91C210 100 204 108 200 118"
        fill={C.sage}
      />

      {/* Wooden/lilac-stone shelf ledge */}
      <rect
        x="40"
        y="142"
        width="180"
        height="12"
        rx="6"
        fill={C.plumTint}
        stroke={C.ink}
        strokeWidth="2.2"
      />
      <path
        d="M62 154V166M198 154V166"
        stroke={C.ink}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * 5. Empty Search: Vintage library card + magnifying glass over open book.
 * Used for Zero Search Results across Explore, Search, and Jawa AI Search.
 */
export function EmptySearchIllustration({
  width = 220,
  height = 170,
  className,
  "aria-label": ariaLabel = "Magnifying glass over open catalog book",
}: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 260 190"
      width={width}
      height={height}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={ariaLabel}
    >
      <circle cx="130" cy="96" r="76" fill={C.bg} />

      {/* Open book */}
      <path
        d="M58 108C80 98 110 100 130 112C150 100 180 98 202 108V150C180 140 150 142 130 154C110 142 80 140 58 150V108Z"
        fill={C.card}
        stroke={C.ink}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M130 112V154" stroke={C.ink} strokeWidth="2" />
      <path
        d="M74 122H114M74 132H106M146 122H186M146 132H178"
        stroke={C.border}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Magnifying glass */}
      <circle
        cx="144"
        cy="78"
        r="28"
        fill={C.plumTint}
        fillOpacity="0.85"
        stroke={C.ink}
        strokeWidth="2.4"
      />
      <circle cx="144" cy="78" r="19" fill={C.card} />
      <path
        d="M164 98L186 120"
        stroke={C.plum}
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M164 98L186 120"
        stroke={C.ink}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Sparkle inside lens */}
      <path
        d="M144 68L146.5 75.5L154 78L146.5 80.5L144 88L141.5 80.5L134 78L141.5 75.5L144 68Z"
        fill={C.apricot}
      />

      {/* Drifting leaves / dust motes */}
      <circle cx="84" cy="68" r="4" fill={C.apricot} opacity="0.7" />
      <circle cx="192" cy="64" r="3" fill={C.plum} opacity="0.5" />
    </svg>
  );
}

/**
 * 6. Lost in the Stacks: Towering books, library ladder, and warm hanging lantern.
 * Used on 404 and 500 error pages.
 */
export function LostInStacksIllustration({
  width = 270,
  height = 210,
  className,
  "aria-label": ariaLabel = "Towering library book stacks with a ladder and lantern",
}: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 300 230"
      width={width}
      height={height}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={ariaLabel}
    >
      {/* Arched alcove */}
      <path
        d="M54 198V104C54 50 97 16 150 16C203 16 246 50 246 104V198H54Z"
        fill={C.bg}
      />

      {/* Left towering stack */}
      <rect x="68" y="172" width="76" height="24" rx="4" fill={C.plum} stroke={C.ink} strokeWidth="2" />
      <rect x="76" y="150" width="66" height="22" rx="4" fill={C.card} stroke={C.ink} strokeWidth="2" />
      <rect x="70" y="128" width="70" height="22" rx="4" fill={C.apricot} stroke={C.ink} strokeWidth="2" />
      <rect x="82" y="108" width="58" height="20" rx="4" fill={C.slate} stroke={C.ink} strokeWidth="2" />
      <rect x="78" y="90" width="54" height="18" rx="4" fill={C.plumTint} stroke={C.ink} strokeWidth="2" />

      {/* Right stack */}
      <rect x="172" y="170" width="66" height="26" rx="4" fill={C.sage} stroke={C.ink} strokeWidth="2" />
      <rect x="178" y="146" width="58" height="24" rx="4" fill={C.card} stroke={C.ink} strokeWidth="2" />
      <rect x="170" y="126" width="62" height="20" rx="4" fill={C.plum} stroke={C.ink} strokeWidth="2" />

      {/* Library ladder leaning across stacks */}
      <path
        d="M148 196L172 64M168 196L192 64"
        stroke={C.ink}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {[84, 108, 132, 156, 180].map((y, idx) => {
        const offset = (180 - y) * 0.18;
        return (
          <path
            key={idx}
            d={`M${150 + offset} ${y}H${170 + offset}`}
            stroke={C.ink}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        );
      })}

      {/* Warm hanging lantern */}
      <path d="M132 16V48" stroke={C.ink} strokeWidth="1.8" />
      <circle cx="132" cy="62" r="22" fill={C.apricotSoft} />
      <rect
        x="123"
        y="48"
        width="18"
        height="24"
        rx="6"
        fill={C.apricot}
        stroke={C.ink}
        strokeWidth="2"
      />
      <circle cx="132" cy="60" r="4" fill="#FFFFFF" />

      {/* Base line */}
      <path d="M36 198H264" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * 7. Library Workshop: Bookbinder's bench with stitched pages, compass, and sparkles.
 * Used in UnderDevelopmentModal for site welcome & WIP features.
 */
export function LibraryWorkshopIllustration({
  width = 220,
  height = 165,
  className,
  "aria-label": ariaLabel = "Bookbinder workbench crafting new JawaShelf chapters",
}: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 260 190"
      width={width}
      height={height}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={ariaLabel}
    >
      <circle cx="130" cy="94" r="76" fill={C.bg} />
      <circle cx="130" cy="94" r="52" fill={C.plumTint} opacity="0.7" />

      {/* Stacked newly bound volumes */}
      <rect x="52" y="130" width="68" height="18" rx="4" fill={C.plum} stroke={C.ink} strokeWidth="2" />
      <rect x="60" y="112" width="60" height="18" rx="4" fill={C.apricot} stroke={C.ink} strokeWidth="2" />
      <rect x="56" y="96" width="54" height="16" rx="4" fill={C.card} stroke={C.ink} strokeWidth="2" />

      {/* Drafting / bookmark card in progress */}
      <rect
        x="130"
        y="62"
        width="76"
        height="86"
        rx="10"
        fill={C.card}
        stroke={C.ink}
        strokeWidth="2.2"
      />
      <rect x="130" y="62" width="76" height="18" rx="8" fill={C.plumTint} />
      <circle cx="144" cy="71" r="3" fill={C.plum} />
      <circle cx="154" cy="71" r="3" fill={C.apricot} />
      <path
        d="M144 96H192M144 108H184M144 120H174"
        stroke={C.border}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Stitched bookmark ribbon */}
      <path
        d="M178 124V156L185 149L192 156V124"
        fill={C.plum}
        stroke={C.ink}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Pencil / stylus crafting tool */}
      <g transform="rotate(-32 108 66)">
        <rect
          x="84"
          y="58"
          width="48"
          height="12"
          rx="4"
          fill={C.sage}
          stroke={C.ink}
          strokeWidth="2"
        />
        <path
          d="M132 58L142 64L132 70V58Z"
          fill={C.apricotSoft}
          stroke={C.ink}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>

      {/* Warm apricot sparkles */}
      <path
        d="M214 48L216.5 54.5L223 57L216.5 59.5L214 66L211.5 59.5L205 57L211.5 54.5L214 48Z"
        fill={C.apricot}
      />
      <circle cx="64" cy="64" r="3.5" fill={C.plum} opacity="0.55" />

      {/* Workbench edge */}
      <path d="M36 148H224" stroke={C.ink} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
