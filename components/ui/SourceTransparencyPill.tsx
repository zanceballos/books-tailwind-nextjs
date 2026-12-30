import React from "react";
import { Badge } from "@chakra-ui/react";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";

export type TransparencySourceLabel =
  | "Live catalog"
  | "Your Firestore shelf"
  | "Your shelf"
  | "AI summary / cached"
  | "AI summary · Cached"
  | "AI summary";

export interface SourceTransparencyPillProps {
  source: TransparencySourceLabel;
}

/**
 * Subtle editorial badge communicating where the active insight or result comes from.
 */
export function SourceTransparencyPill({ source }: SourceTransparencyPillProps) {
  const isAi = source.startsWith("AI summary");
  const isShelf = source === "Your Firestore shelf" || source === "Your shelf";

  return (
    <Badge
      fontSize="9px"
      fontWeight={600}
      letterSpacing="0.02em"
      textTransform="none"
      px={2}
      py={0.5}
      borderRadius="full"
      border="1px solid"
      borderColor={
        isAi
          ? EDITORIAL_TOKENS.colors.apricotBorder
          : EDITORIAL_TOKENS.colors.border
      }
      bg={
        isAi
          ? EDITORIAL_TOKENS.colors.apricotSoft
          : isShelf
          ? EDITORIAL_TOKENS.colors.accentSoft
          : EDITORIAL_TOKENS.colors.surface
      }
      color={
        isAi
          ? EDITORIAL_TOKENS.colors.apricotInk
          : isShelf
          ? EDITORIAL_TOKENS.colors.accent
          : EDITORIAL_TOKENS.colors.inkMuted
      }
      flexShrink={0}
    >
      {source}
    </Badge>
  );
}

export default SourceTransparencyPill;
