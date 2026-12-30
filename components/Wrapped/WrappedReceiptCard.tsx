import React, { useState } from "react";
import {
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  Stack,
  Text,
  VStack,
} from "@chakra-ui/react";
import { FiCheck, FiCopy, FiDownload, FiPrinter } from "react-icons/fi";
import type { WrappedDeck, WrappedTone } from "../../lib/wrappedBuilder";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { useEditorialToast } from "../ui/ToastProvider";

export interface WrappedReceiptCardProps {
  deck: WrappedDeck;
  tone: WrappedTone;
  overrideTitle?: string;
  overrideNote?: string;
  showActions?: boolean;
  compact?: boolean;
  tilt?: boolean;
}

function buildPlainTextLedger(
  deck: WrappedDeck,
  tone: WrappedTone,
  title: string,
  note: string
): string {
  const header =
    tone === "roast" ? "OVERDUE NOTICE · JAWA SHELF" : "EX LIBRIS · JAWA SHELF";
  return [
    `${header} (${deck.window.label.toUpperCase()})`,
    `CALL NO: ${deck.receipt.callNumber}  |  ${tone.toUpperCase()} EDITION`,
    "────────────────────────────────────",
    ...deck.receipt.rows.map((r) => `${r.label.padEnd(16, " ")} ${r.value}`),
    "────────────────────────────────────",
    title,
    note,
    "",
    `${deck.readingTexture} · ${deck.genreDrift.label} · ${deck.receipt.stamp}`,
  ].join("\n");
}

/**
 * Exports a crisp Ex-Libris / Overdue Notice PNG via pure SVG -> Canvas.
 */
function downloadLedgerPng(
  deck: WrappedDeck,
  tone: WrappedTone,
  title: string,
  note: string
): void {
  const esc = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const isRoast = tone === "roast";
  const width = 560;
  const rowStartY = 212;
  const rowHeight = 34;
  const rowsHeight = deck.receipt.rows.length * rowHeight;
  const height = rowStartY + rowsHeight + 230;

  const wrapText = (text: string, maxChars: number): string[] => {
    const words = text.split(/\s+/);
    const out: string[] = [];
    let current = "";
    for (const w of words) {
      if ((current + " " + w).trim().length <= maxChars) {
        current = (current + " " + w).trim();
      } else {
        if (current) out.push(current);
        current = w;
      }
    }
    if (current) out.push(current);
    return out.slice(0, 4);
  };

  const noteLines = wrapText(note, 44);
  const verdictY = rowStartY + rowsHeight + 48;
  const plateBg = isRoast ? "#F6ECEF" : "#FAF4F0";
  const accent = isRoast ? "#572D4F" : "#6D3B63";

  const rowsSvg = deck.receipt.rows
    .map((r, idx) => {
      const y = rowStartY + idx * rowHeight;
      return `
        <text x="72" y="${y}" font-family="ui-monospace, monospace" font-size="14" letter-spacing="0.4" fill="#6B5B6E">${esc(
          r.label
        )}</text>
        <text x="${width - 72}" y="${y}" text-anchor="end" font-family="Georgia, serif" font-size="16" font-weight="600" fill="#211A23">${esc(
          r.value
        )}</text>
        <line x1="72" y1="${y + 11}" x2="${width - 72}" y2="${y + 11}" stroke="${accent}" stroke-opacity="0.16" stroke-width="1"/>
      `;
    })
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" fill="#231927"/>
    <rect x="28" y="28" width="${width - 56}" height="${height - 56}" rx="6" fill="${plateBg}"/>
    <rect x="42" y="42" width="${width - 84}" height="${height - 84}" rx="3" fill="none" stroke="${accent}" stroke-opacity="0.48" stroke-width="1.5"/>
    <rect x="48" y="48" width="${width - 96}" height="${height - 96}" rx="2" fill="none" stroke="${accent}" stroke-opacity="0.22" stroke-width="0.75"/>
    ${
      isRoast
        ? `<rect x="48" y="48" width="${width - 96}" height="46" fill="#462240"/><text x="${width / 2}" y="77" text-anchor="middle" font-family="ui-monospace, monospace" font-size="12" font-weight="700" letter-spacing="2.8" fill="#F7EAEF">OVERDUE NOTICE · JAWA DESK</text>`
        : `<text x="${width / 2}" y="94" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" letter-spacing="2.4" fill="${accent}">EX LIBRIS · JAWA SHELF</text>`
    }
    <text x="${width / 2}" y="132" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-weight="700" fill="#211A23">${esc(
      deck.window.label
    )}</text>
    <text x="${width / 2}" y="156" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" letter-spacing="1.2" fill="#7B6A7E">CALL NO. ${esc(
      deck.receipt.callNumber
    )}</text>
    <line x1="72" y1="176" x2="${width - 72}" y2="176" stroke="#211A23" stroke-opacity="0.35" stroke-width="1"/>
    ${rowsSvg}
    <line x1="88" y1="${verdictY - 12}" x2="88" y2="${verdictY + 34 + noteLines.length * 20}" stroke="${accent}" stroke-width="2.5"/>
    <text x="104" y="${verdictY + 8}" font-family="Georgia, serif" font-size="21" font-weight="700" fill="${accent}">${esc(
      title
    )}</text>
    ${noteLines
      .map(
        (line, i) =>
          `<text x="104" y="${verdictY + 34 + i * 20}" font-family="Georgia, serif" font-style="italic" font-size="14" fill="#514454">${esc(
            line
          )}</text>`
      )
      .join("")}
    <g transform="translate(${width - 118}, ${height - 102}) rotate(-11)">
      <circle cx="0" cy="0" r="34" fill="${isRoast ? "#462240" : "none"}" stroke="${accent}" stroke-width="1.8" stroke-dasharray="${isRoast ? "none" : "3 2"}"/>
      <text x="0" y="-4" text-anchor="middle" font-family="ui-monospace, monospace" font-size="8" font-weight="700" letter-spacing="1" fill="${isRoast ? "#FAF4F0" : accent}">${isRoast ? "OVERDUE" : "JAWA"}</text>
      <text x="0" y="9" text-anchor="middle" font-family="ui-monospace, monospace" font-size="7" letter-spacing="0.8" fill="${isRoast ? "#F0BE93" : accent}">${isRoast ? "RETURN!" : "FILED"}</text>
    </g>
    <text x="72" y="${height - 68}" font-family="ui-monospace, monospace" font-size="10" letter-spacing="1.2" fill="#8D8291">${esc(
      deck.readingTexture.toUpperCase()
    )} · ${esc(tone.toUpperCase())} FOLIO</text>
  </svg>`;

  const img = new Image();
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(2, 2);
      ctx.drawImage(img, 0, 0);
      const a = document.createElement("a");
      a.download = `jawashelf-${isRoast ? "overdue" : "ex-libris"}-${deck.window.periodKey}.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
    }
    URL.revokeObjectURL(url);
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}

/**
 * Ex-Libris Bookplate (`ExLibrisCard`) with distinct **Nice** (warm cream/fig)
 * vs. **Roast** ("Overdue Notice" deep plum stamp) visual treatment.
 */
export function WrappedReceiptCard({
  deck,
  tone,
  overrideTitle,
  overrideNote,
  showActions = true,
  compact = false,
  tilt = false,
}: WrappedReceiptCardProps) {
  const toast = useEditorialToast();
  const [copied, setCopied] = useState(false);

  const isRoast = tone === "roast";
  const accentColor = isRoast ? "#462240" : "#6D3B63";
  const plateBg = isRoast ? "#F6ECEF" : "#FAF4F0";

  const verdictTitle =
    overrideTitle?.trim() ||
    (isRoast ? deck.receipt.roastTitle : deck.receipt.niceTitle);
  const verdictNote =
    overrideNote?.trim() ||
    (isRoast ? deck.receipt.roastPrescription : deck.receipt.niceNote);

  const handleCopy = async () => {
    const text = buildPlainTextLedger(deck, tone, verdictTitle, verdictNote);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast({
        title: "Ledger copied",
        description: "Paste your Ex-Libris summary anywhere.",
        status: "success",
        duration: 2400,
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: "Clipboard unavailable",
        description: "Try Print Ledger or Save PNG instead.",
        status: "warning",
        duration: 2400,
      });
    }
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") window.print();
  };

  const handleDownload = () => {
    downloadLedgerPng(deck, tone, verdictTitle, verdictNote);
    toast({
      title: isRoast ? "Exporting Overdue Notice" : "Exporting Ex-Libris PNG",
      description: `Saved jawashelf-${isRoast ? "overdue" : "ex-libris"}-${deck.window.periodKey}.png`,
      status: "success",
      duration: 2400,
    });
  };

  return (
    <Box
      className="wrapped-print-target"
      w="100%"
      maxW={compact ? "330px" : "420px"}
      mx="auto"
    >
      <Box
        bg={plateBg}
        color="#211A23"
        borderRadius="10px"
        p={compact ? 2.5 : 3}
        boxShadow="0 22px 44px -20px rgba(24, 14, 28, 0.42)"
        border="1px solid"
        borderColor={isRoast ? "rgba(70, 34, 64, 0.38)" : "rgba(109, 59, 99, 0.25)"}
        transform={tilt ? "rotate(-0.8deg)" : undefined}
        transition="transform 0.22s ease"
        _hover={tilt ? { transform: "rotate(0deg)" } : undefined}
      >
        <Box
          border="1.5px solid"
          borderColor={isRoast ? "rgba(70, 34, 64, 0.56)" : "rgba(109, 59, 99, 0.42)"}
          borderRadius="4px"
          p="3px"
        >
          <Box
            border="1px solid"
            borderColor={isRoast ? "rgba(70, 34, 64, 0.28)" : "rgba(109, 59, 99, 0.22)"}
            borderRadius="2px"
            overflow="hidden"
          >
            {isRoast && (
              <Box bg="#462240" color="#F7EAEF" py={1.5} px={3} textAlign="center">
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.mono}
                  fontSize="10px"
                  fontWeight={700}
                  letterSpacing="0.22em"
                >
                  OVERDUE NOTICE · JAWA DESK
                </Text>
              </Box>
            )}

            <Box px={compact ? 4 : 6} py={compact ? 4 : 5}>
              <VStack spacing={1} textAlign="center" mb={3.5}>
                {!isRoast && (
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.mono}
                    fontSize="10px"
                    fontWeight={700}
                    letterSpacing="0.2em"
                    color={accentColor}
                  >
                    EX LIBRIS · JAWA SHELF
                  </Text>
                )}
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.display}
                  fontSize={compact ? "lg" : "2xl"}
                  fontWeight={600}
                  color="#211A23"
                  lineHeight="1.15"
                >
                  {deck.window.label}
                </Text>
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.mono}
                  fontSize="9.5px"
                  letterSpacing="0.08em"
                  color="#7B6A7E"
                >
                  CALL NO. {deck.receipt.callNumber}
                </Text>
              </VStack>

              <Box borderTop="1px solid rgba(33, 26, 35, 0.28)" mb={2} />

              <Stack spacing={0}>
                {deck.receipt.rows.map((row) => (
                  <Flex
                    key={row.label}
                    justify="space-between"
                    align="baseline"
                    gap={3}
                    py={compact ? 1 : 1.5}
                    borderBottom="1px solid rgba(109, 59, 99, 0.14)"
                  >
                    <Text
                      fontFamily={EDITORIAL_TOKENS.fonts.mono}
                      fontSize={compact ? "10px" : "11px"}
                      color="#6B5B6E"
                    >
                      {row.label}
                    </Text>
                    <Text
                      fontFamily={EDITORIAL_TOKENS.fonts.serif}
                      fontSize={compact ? "11px" : "13px"}
                      fontWeight={600}
                      color="#211A23"
                      textAlign="right"
                      sx={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {row.value}
                    </Text>
                  </Flex>
                ))}
              </Stack>

              <Flex mt={4} align="flex-end" justify="space-between" gap={3}>
                <Box
                  flex={1}
                  pl={3}
                  borderLeft="2.5px solid"
                  borderColor={accentColor}
                  minW={0}
                >
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.display}
                    fontSize={compact ? "sm" : "md"}
                    fontWeight={600}
                    color={accentColor}
                    lineHeight="1.2"
                    mb={1}
                  >
                    {verdictTitle}
                  </Text>
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.serif}
                    fontStyle="italic"
                    fontSize={compact ? "11px" : "xs"}
                    color="#514454"
                    lineHeight="1.5"
                  >
                    {verdictNote}
                  </Text>
                </Box>

                <Flex
                  flexShrink={0}
                  w={compact ? "54px" : "62px"}
                  h={compact ? "54px" : "62px"}
                  borderRadius="full"
                  bg={isRoast ? "#462240" : "transparent"}
                  border="1.5px"
                  borderStyle={isRoast ? "solid" : "dashed"}
                  borderColor={isRoast ? "#462240" : "rgba(109, 59, 99, 0.72)"}
                  color={isRoast ? "#FAF4F0" : "#6D3B63"}
                  direction="column"
                  align="center"
                  justify="center"
                  transform="rotate(-11deg)"
                  fontFamily={EDITORIAL_TOKENS.fonts.mono}
                  textAlign="center"
                  lineHeight="1.15"
                >
                  <Text fontSize="7.5px" fontWeight={700} letterSpacing="0.08em">
                    {isRoast ? "OVERDUE" : "JAWA"}
                  </Text>
                  <Text
                    fontSize="6.5px"
                    letterSpacing="0.06em"
                    color={isRoast ? "#F0BE93" : "inherit"}
                    opacity={isRoast ? 1 : 0.85}
                  >
                    {isRoast ? "RETURN!" : deck.window.isClosed ? "FILED" : "ACTIVE"}
                  </Text>
                </Flex>
              </Flex>

              <Flex
                justify="space-between"
                align="baseline"
                mt={3.5}
                pt={2}
                borderTop="1px solid rgba(109, 59, 99, 0.16)"
                fontFamily={EDITORIAL_TOKENS.fonts.mono}
                fontSize="9px"
                lineHeight="1"
                letterSpacing="0.08em"
                color="#8D8291"
              >
                <Text>{deck.readingTexture.toUpperCase()}</Text>
                <Text>{tone.toUpperCase()} FOLIO</Text>
              </Flex>
            </Box>
          </Box>
        </Box>
      </Box>

      {showActions && (
        <HStack
          className="wrapped-no-print"
          justify="center"
          spacing={2}
          mt={5}
          flexWrap="wrap"
        >
          <Button
            size="sm"
            minH={{ base: "40px", sm: "32px" }}
            variant="editorialOutline"
            leftIcon={<Icon as={copied ? FiCheck : FiCopy} boxSize={3.5} />}
            onClick={handleCopy}
          >
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button
            size="sm"
            minH={{ base: "40px", sm: "32px" }}
            variant="editorialOutline"
            leftIcon={<Icon as={FiDownload} boxSize={3.5} />}
            onClick={handleDownload}
          >
            Save PNG
          </Button>
          <Button
            size="sm"
            minH={{ base: "40px", sm: "32px" }}
            variant="editorial"
            leftIcon={<Icon as={FiPrinter} boxSize={3.5} />}
            onClick={handlePrint}
          >
            Print Ledger
          </Button>
        </HStack>
      )}
    </Box>
  );
}

export { WrappedReceiptCard as ExLibrisCard };
export default WrappedReceiptCard;
