import React, { useEffect, useMemo, useState } from "react";
import { AspectRatio, Box, Flex, Image, Text, type BoxProps } from "@chakra-ui/react";
import { motion } from "framer-motion";
import { getOpenLibraryCoverUrl } from "../../lib/googleBooks";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";

export type BookCoverSize = "xs" | "sm" | "md" | "lg" | "full";

export interface BookCoverProps {
  src?: string | null;
  fallbackSrc?: string | null;
  isbn13?: string | null;
  isbn10?: string | null;
  title: string;
  authors?: string[];
  size?: BookCoverSize;
  interactive?: boolean;
  onClick?: () => void;
  width?: BoxProps["w"];
  borderRadius?: BoxProps["borderRadius"];
  alt?: string;
}

const SIZE_WIDTH_MAP: Record<BookCoverSize, BoxProps["w"]> = {
  xs: "56px",
  sm: "106px",
  md: "152px",
  lg: "216px",
  full: "100%",
};

interface ClothPalette {
  cloth: string;
  spine: string;
  rule: string;
  ink: string;
  muted: string;
}

/**
 * Muted literary bookcloth swatches (plum, slate-blue, sage, claret, dusty rose, indigo)
 * for deterministic hardcover fallbacks with zero brown tones.
 */
const CLOTH_PALETTES: readonly ClothPalette[] = [
  {
    // Plum
    cloth: "#EFE8F0",
    spine: "#6D3B63",
    rule: "#D4956A",
    ink: "#211A23",
    muted: "#6B606E",
  },
  {
    // Slate-blue
    cloth: "#E8ECF1",
    spine: "#435970",
    rule: "#7E96AE",
    ink: "#211A23",
    muted: "#586675",
  },
  {
    // Sage
    cloth: "#E8EFEA",
    spine: "#4F6B5B",
    rule: "#7F9B8B",
    ink: "#211A23",
    muted: "#586860",
  },
  {
    // Claret
    cloth: "#F2E9EC",
    spine: "#7D3549",
    rule: "#D4956A",
    ink: "#211A23",
    muted: "#6E5B62",
  },
  {
    // Dusty rose
    cloth: "#F3EBEF",
    spine: "#9A6177",
    rule: "#C796A8",
    ink: "#211A23",
    muted: "#6F5D66",
  },
  {
    // Indigo
    cloth: "#EAEBF3",
    spine: "#464C78",
    rule: "#848AB5",
    ink: "#211A23",
    muted: "#5B5F7A",
  },
];

function pickClothPalette(seed: string): ClothPalette {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return CLOTH_PALETTES[Math.abs(hash) % CLOTH_PALETTES.length];
}

const MotionBox = motion(Box);

/**
 * Tactile 2:3 editorial book cover with realistic physical shadow, subtle spine crease,
 * automatic Open Library ISBN fallback, broken/placeholder dimension detection (<80px),
 * and a Bespoke Cloth Hardcover fallback so grey "image not available" boxes never appear.
 */
export function BookCover({
  src,
  fallbackSrc,
  isbn13,
  isbn10,
  title,
  authors = [],
  size = "md",
  interactive = true,
  onClick,
  width,
  borderRadius = "6px",
  alt,
}: BookCoverProps) {
  const openLibUrl = useMemo(
    () => fallbackSrc || getOpenLibraryCoverUrl(isbn13, isbn10),
    [fallbackSrc, isbn13, isbn10]
  );

  // Build ordered candidate image sources: primary Google cover -> Open Library ISBN cover
  const candidates = useMemo(() => {
    const urls: string[] = [];
    if (src && src.trim() && src !== "/default-book.svg") {
      urls.push(src.trim());
    }
    if (openLibUrl && !urls.includes(openLibUrl)) {
      urls.push(openLibUrl);
    }
    return urls;
  }, [src, openLibUrl]);

  const [sourceIndex, setSourceIndex] = useState(0);

  useEffect(() => {
    setSourceIndex(0);
  }, [src, openLibUrl]);

  const activeUrl =
    sourceIndex < candidates.length ? candidates[sourceIndex] : null;

  const advanceSource = () => {
    setSourceIndex((prev) => prev + 1);
  };

  const palette = useMemo(
    () => pickClothPalette(`${title}:${authors[0] ?? ""}`),
    [title, authors]
  );

  const primaryAuthor = authors[0] || "";
  const resolvedWidth = width ?? SIZE_WIDTH_MAP[size];
  const isCompact = size === "xs" || size === "sm";

  return (
    <MotionBox
      w={resolvedWidth}
      flexShrink={0}
      position="relative"
      borderRadius={borderRadius}
      overflow="hidden"
      cursor={onClick || interactive ? "pointer" : "default"}
      onClick={onClick}
      boxShadow={EDITORIAL_TOKENS.shadows.book}
      bg={palette.cloth}
      border="1px solid"
      borderColor="rgba(33, 26, 35, 0.08)"
      whileHover={
        interactive
          ? {
              y: -5,
              boxShadow: EDITORIAL_TOKENS.shadows.bookHover,
              transition: { duration: 0.22, ease: "easeOut" },
            }
          : undefined
      }
      whileTap={interactive && onClick ? { scale: 0.985 } : undefined}
    >
      <AspectRatio ratio={2 / 3} w="100%">
        {activeUrl ? (
          <Box position="relative" w="100%" h="100%" bg={palette.cloth}>
            <Image
              key={activeUrl}
              src={activeUrl}
              alt={alt || `Cover of ${title}`}
              w="100%"
              h="100%"
              objectFit="cover"
              loading="lazy"
              onError={advanceSource}
              onLoad={(event) => {
                const img = event.currentTarget;
                // Detect 1x1 pixels or suspiciously small placeholder stubs (< 80px wide)
                if (img.naturalWidth < 80 || img.naturalHeight < 100) {
                  advanceSource();
                }
              }}
            />
            {/* Subtle book spine crease & paper-edge highlight */}
            <Box
              position="absolute"
              inset={0}
              pointerEvents="none"
              bgGradient="linear(to-r, rgba(33,26,35,0.22) 0%, rgba(255,255,255,0.2) 3.5%, rgba(33,26,35,0.06) 6.5%, rgba(255,255,255,0) 13%, rgba(33,26,35,0.06) 100%)"
            />
          </Box>
        ) : (
          /* Bespoke Cloth Hardcover Fallback */
          <Flex
            w="100%"
            h="100%"
            bg={palette.cloth}
            position="relative"
            direction="column"
            justify="space-between"
            pl={isCompact ? 3 : 5}
            pr={isCompact ? 2.5 : 4}
            py={isCompact ? 2.5 : 4}
            textAlign="left"
            userSelect="none"
            bgImage="radial-gradient(rgba(33,26,35,0.035) 1px, transparent 0)"
            bgSize="6px 6px"
          >
            {/* Bookcloth spine band */}
            <Box
              position="absolute"
              left={0}
              top={0}
              bottom={0}
              w={isCompact ? "6px" : "10px"}
              bg={palette.spine}
            />
            {/* Spine crease groove */}
            <Box
              position="absolute"
              left={isCompact ? "7px" : "12px"}
              top={0}
              bottom={0}
              w="1px"
              bg="rgba(33, 26, 35, 0.12)"
            />
            {/* Fine inset bookplate border */}
            <Box
              position="absolute"
              top={isCompact ? "6px" : "11px"}
              right={isCompact ? "6px" : "11px"}
              bottom={isCompact ? "6px" : "11px"}
              left={isCompact ? "12px" : "19px"}
              border="1px solid"
              borderColor="rgba(33, 26, 35, 0.11)"
              borderRadius="2px"
              pointerEvents="none"
            />

            <Box zIndex={1} pt={0.5}>
              <Box
                w={isCompact ? "14px" : "24px"}
                h="2px"
                bg={palette.rule}
                mb={isCompact ? 1.5 : 2.5}
              />
              <Text
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontWeight={600}
                fontSize={size === "xs" ? "9px" : isCompact ? "xs" : "sm"}
                lineHeight="1.25"
                color={palette.ink}
                noOfLines={isCompact ? 3 : 4}
              >
                {title}
              </Text>
            </Box>

            {primaryAuthor && (
              <Text
                zIndex={1}
                fontFamily={EDITORIAL_TOKENS.fonts.body}
                fontSize={size === "xs" ? "8px" : isCompact ? "10px" : "11px"}
                fontWeight={500}
                letterSpacing="0.02em"
                color={palette.muted}
                noOfLines={1}
                pt={2}
              >
                {primaryAuthor}
              </Text>
            )}
          </Flex>
        )}
      </AspectRatio>
    </MotionBox>
  );
}

export default BookCover;
