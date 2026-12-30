import React, { useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  Select,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { FiZap } from "react-icons/fi";
import { auth } from "../../config/firebase";
import { useAuth } from "../../service/AuthService";
import type { ShelfBookEntry } from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { JawaMascot, type JawaMood } from "../mascots/JawaMascot";
import { SourceTransparencyPill } from "../ui/SourceTransparencyPill";
import { useEditorialToast } from "../ui/ToastProvider";

export interface ShelfMatchmakerCardProps {
  wantBooks: ShelfBookEntry[];
}

/**
 * Lightweight "Pick My Next Read" shelf matchmaker.
 * Lets readers select 2 Want-to-Read titles and asks Jawa (`mode: "versus"`)
 * to playfully argue which one to start tonight.
 */
export function ShelfMatchmakerCard({ wantBooks }: ShelfMatchmakerCardProps) {
  const { currentUser } = useAuth();
  const toast = useEditorialToast();
  const [firstId, setFirstId] = useState<string>("");
  const [secondId, setSecondId] = useState<string>("");
  const [status, setStatus] = useState<"idle" | "searching" | "success" | "rate_limited">("idle");
  const [verdict, setVerdict] = useState<{
    winnerTitle: string;
    text: string;
    fallback: boolean;
  } | null>(null);

  const selectedFirst = useMemo(
    () => wantBooks.find((e) => e.book.id === firstId) ?? wantBooks[0] ?? null,
    [firstId, wantBooks]
  );
  const selectedSecond = useMemo(
    () =>
      wantBooks.find((e) => e.book.id === secondId && e.book.id !== selectedFirst?.book.id) ??
      wantBooks.find((e) => e.book.id !== selectedFirst?.book.id) ??
      null,
    [secondId, wantBooks, selectedFirst?.book.id]
  );

  if (wantBooks.length < 2 || !selectedFirst || !selectedSecond) return null;

  const handleBattle = async () => {
    if (status === "searching") return;
    if (!currentUser || !auth?.currentUser) {
      toast({
        title: "Sign in to unlock Jawa AI",
        description: "Sign in to pit books against each other with Jawa.",
        status: "info",
        icon: "jawa",
        duration: 4200,
        action: { label: "Sign in", href: "/account/login" },
      });
      return;
    }
    setStatus("searching");
    setVerdict(null);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      try {
        const token = await auth.currentUser.getIdToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      } catch {
        // Proceed without token -> server will enforce auth
      }

      const res = await fetch("/api/ai/companion", {
        method: "POST",
        headers,
        body: JSON.stringify({
          mode: "versus",
          mood: "tonight's reading session",
          books: [
            {
              id: selectedFirst.book.id,
              title: selectedFirst.book.title,
              authors: selectedFirst.book.authors.slice(0, 2),
              categories: selectedFirst.book.categories.slice(0, 2),
            },
            {
              id: selectedSecond.book.id,
              title: selectedSecond.book.title,
              authors: selectedSecond.book.authors.slice(0, 2),
              categories: selectedSecond.book.categories.slice(0, 2),
            },
          ],
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        winnerTitle?: string;
        text?: string;
        fallback?: boolean;
      };
      setVerdict({
        winnerTitle: json.winnerTitle || selectedFirst.book.title,
        text: json.text || `Start "${selectedFirst.book.title}" tonight!`,
        fallback: Boolean(json.fallback),
      });
      setStatus(res.status === 429 || json.fallback ? "rate_limited" : "success");
    } catch {
      setVerdict({
        winnerTitle: selectedFirst.book.title,
        text: `Flip a coin — Jawa leans toward "${selectedFirst.book.title}" tonight.`,
        fallback: true,
      });
      setStatus("rate_limited");
    }
  };

  const mood: JawaMood =
    status === "searching" ? "searching" : status === "rate_limited" ? "rate_limited" : status === "success" ? "excited" : "idle";

  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="16px"
      p={4}
    >
      <Flex
        direction={{ base: "column", md: "row" }}
        align={{ base: "flex-start", md: "center" }}
        justify="space-between"
        gap={3}
        mb={3}
      >
        <HStack spacing={2.5}>
          <Flex
            w="34px"
            h="34px"
            borderRadius="10px"
            bg={EDITORIAL_TOKENS.colors.aubergine}
            align="center"
            justify="center"
            flexShrink={0}
          >
            <JawaMascot mood={mood} size={28} showBadge={false} />
          </Flex>
          <Box>
            <HStack spacing={2}>
              <Heading as="h3" fontFamily={EDITORIAL_TOKENS.fonts.display} fontSize="md">
                Pick My Next Read
              </Heading>
              {verdict && (
                <SourceTransparencyPill source={verdict.fallback ? "Your shelf" : "AI summary"} />
              )}
            </HStack>
            <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
              Pit two Want-to-Read titles against each other.
            </Text>
          </Box>
        </HStack>

        <Button
          size="xs"
          variant="editorial"
          leftIcon={<Icon as={FiZap} boxSize={3} />}
          isLoading={status === "searching"}
          loadingText="Debating"
          onClick={handleBattle}
        >
          Let Jawa Decide
        </Button>
      </Flex>

      <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={2.5}>
        <Select
          size="sm"
          borderRadius="lg"
          value={selectedFirst.book.id}
          onChange={(e) => setFirstId(e.target.value)}
        >
          {wantBooks.map((entry) => (
            <option key={entry.book.id} value={entry.book.id}>
              {entry.book.title}
            </option>
          ))}
        </Select>
        <Select
          size="sm"
          borderRadius="lg"
          value={selectedSecond.book.id}
          onChange={(e) => setSecondId(e.target.value)}
        >
          {wantBooks
            .filter((entry) => entry.book.id !== selectedFirst.book.id)
            .map((entry) => (
              <option key={entry.book.id} value={entry.book.id}>
                {entry.book.title}
              </option>
            ))}
        </Select>
      </SimpleGrid>

      {verdict && (
        <Stack
          mt={3}
          p={3}
          borderRadius="12px"
          bg={EDITORIAL_TOKENS.colors.surface}
          border="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
          spacing={1}
        >
          <HStack spacing={2} flexWrap="wrap">
            <Badge variant="editorialAccent" fontSize="10px">
              Winner
            </Badge>
            <Text fontSize="xs" fontWeight={700} color={EDITORIAL_TOKENS.colors.ink}>
              {verdict.winnerTitle}
            </Text>
          </HStack>
          <Text fontFamily={EDITORIAL_TOKENS.fonts.serif} fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
            {verdict.text}
          </Text>
        </Stack>
      )}
    </Box>
  );
}

export default ShelfMatchmakerCard;
