import React, { useEffect, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  IconButton,
  Text,
} from "@chakra-ui/react";
import { AnimatePresence, motion } from "framer-motion";
import { FiX, FiZap } from "react-icons/fi";
import { auth } from "../config/firebase";
import { JAWA_RATE_LIMIT_MESSAGE } from "../lib/aiClient";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import { JawaMascot, type JawaMood } from "./mascots/JawaMascot";
import { useHydratedReducedMotion } from "./motion/MotionPrimitives";
import { SourceTransparencyPill } from "./ui/SourceTransparencyPill";
import { useEditorialToast } from "./ui/ToastProvider";

const MotionBox = motion(Box);

export type JawaRecapStatus = "idle" | "searching" | "success" | "rate_limited";

export interface JawaRecapState {
  status: JawaRecapStatus;
  text: string;
  bullets?: string[];
  message?: string;
  progressBucket?: number;
  progressPercent?: number;
  pagesRead?: number;
  totalPages?: number | null;
  cached?: boolean;
  fallback?: boolean;
}

export interface UseJawaRecapInput {
  volumeId: string | null;
  title: string;
  authors: string[];
  categories?: string[];
  description?: string;
  pagesRead: number;
  totalPages: number | null;
  progressPercent: number;
}

const INITIAL_STATE: JawaRecapState = { status: "idle", text: "" };

/**
 * Floors a reading percentage to match the server's 25% cache bucket (0/25/50/75/100).
 */
export function floorProgressBucket(percent: number): number {
  if (!Number.isFinite(percent) || percent <= 0) return 0;
  if (percent >= 100) return 100;
  return Math.floor(percent / 25) * 25;
}

/**
 * On-demand hook for Jawa's spoiler-safe "Previously On…" recap.
 * Never auto-fires on mount; aborts cleanly on unmount or milestone changes.
 */
export function useJawaRecap(input: UseJawaRecapInput) {
  const toast = useEditorialToast();
  const [recap, setRecap] = useState<JawaRecapState>(INITIAL_STATE);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);
  const controllerRef = useRef<AbortController | null>(null);

  const progressBucket = floorProgressBucket(input.progressPercent);
  const hasStarted = input.pagesRead > 0 || input.progressPercent > 0;

  useEffect(() => {
    controllerRef.current?.abort();
    setRecap(INITIAL_STATE);
  }, [input.volumeId, progressBucket, hasStarted]);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const dismiss = () => {
    controllerRef.current?.abort();
    setRecap(INITIAL_STATE);
  };

  const trigger = async () => {
    if (!input.title.trim() || recap.status === "searching" || cooldownSeconds > 0) {
      return;
    }

    if (!auth?.currentUser) {
      toast({
        title: "Sign in to unlock Jawa AI",
        description: "Sign in for spoiler-safe recaps synced to your reading progress.",
        status: "info",
        icon: "jawa",
        duration: 4200,
        action: { label: "Sign in", href: "/account/login" },
      });
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setRecap({
      status: "searching",
      text: "",
      progressBucket,
      progressPercent: input.progressPercent,
      pagesRead: input.pagesRead,
      totalPages: input.totalPages,
    });

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      try {
        const user = auth?.currentUser;
        if (user && typeof user.getIdToken === "function") {
          const token = await user.getIdToken();
          if (token) headers.Authorization = `Bearer ${token}`;
        }
      } catch {
        // Proceed as guest if token retrieval fails
      }

      const res = await fetch("/api/ai/companion", {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          mode: "recap",
          volumeId: input.volumeId ?? undefined,
          title: input.title,
          authors: input.authors,
          categories: input.categories ?? [],
          description: input.description ?? "",
          pagesRead: input.pagesRead,
          totalPages: input.totalPages ?? undefined,
          progressPercent: input.progressPercent,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        text?: string;
        bullets?: string[];
        message?: string;
        progressBucket?: number;
        progressPercent?: number;
        pagesRead?: number;
        cached?: boolean;
        fallback?: boolean;
        retryAfter?: number;
      };

      if (controller.signal.aborted) return;

      if (res.status === 429) {
        const retryAfter =
          typeof data.retryAfter === "number" && Number.isFinite(data.retryAfter)
            ? Math.min(120, Math.max(5, Math.round(data.retryAfter)))
            : 60;
        setCooldownSeconds(retryAfter);
        setRecap({
          status: "rate_limited",
          text: data.text?.trim() || "",
          message: data.message || JAWA_RATE_LIMIT_MESSAGE,
          progressBucket: data.progressBucket ?? progressBucket,
          progressPercent:
            typeof data.progressPercent === "number"
              ? data.progressPercent
              : input.progressPercent,
          pagesRead:
            typeof data.pagesRead === "number" ? data.pagesRead : input.pagesRead,
          totalPages: input.totalPages,
          cached: false,
          fallback: true,
        });
        return;
      }

      if (data.text && data.text.trim()) {
        const bullets = Array.isArray(data.bullets)
          ? data.bullets.filter((b): b is string => typeof b === "string" && b.trim().length > 0).slice(0, 3)
          : undefined;
        setRecap({
          status: "success",
          text: data.text.trim(),
          bullets,
          message: data.fallback ? data.message : undefined,
          progressBucket: data.progressBucket ?? progressBucket,
          progressPercent:
            typeof data.progressPercent === "number"
              ? data.progressPercent
              : input.progressPercent,
          pagesRead:
            typeof data.pagesRead === "number" ? data.pagesRead : input.pagesRead,
          totalPages: input.totalPages,
          cached: Boolean(data.cached),
          fallback: Boolean(data.fallback),
        });
        return;
      }

      setRecap(INITIAL_STATE);
      toast({
        title: "Recap unavailable",
        description:
          data.message || "Couldn't generate a recap right now. Try again soon.",
        status: "warning",
        duration: 3000,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      if (!controller.signal.aborted) {
        setRecap(INITIAL_STATE);
        toast({
          title: "Recap unavailable",
          description: "Couldn't reach Jawa right now. Please try again.",
          status: "warning",
          duration: 3000,
        });
      }
    }
  };

  return { recap, cooldownSeconds, trigger, dismiss };
}

export function JawaRecapButton({
  isLoading,
  cooldownSeconds,
  onClick,
}: {
  isLoading: boolean;
  cooldownSeconds: number;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      size="xs"
      variant="editorialOutline"
      leftIcon={<Icon as={FiZap} boxSize={3} />}
      isLoading={isLoading}
      loadingText="Recapping"
      isDisabled={cooldownSeconds > 0}
      onClick={onClick}
    >
      {cooldownSeconds > 0 ? `Wait ${cooldownSeconds}s` : "Jawa, catch me up"}
    </Button>
  );
}

export function JawaRecapPanel({
  recap,
  onDismiss,
  mt = 3.5,
}: {
  recap: JawaRecapState;
  onDismiss: () => void;
  mt?: number | string;
}) {
  const reducedMotion = useHydratedReducedMotion();
  const isRateLimited = recap.status === "rate_limited";
  const mascotMood: JawaMood =
    recap.status === "searching"
      ? "searching"
      : isRateLimited
      ? "rate_limited"
      : "success";

  return (
    <AnimatePresence initial={false}>
      {recap.status !== "idle" && (
        <MotionBox
          key="jawa-recap-panel"
          mt={mt}
          p={3}
          borderRadius="12px"
          bg={EDITORIAL_TOKENS.colors.surface}
          border="1px solid"
          borderColor={
            isRateLimited
              ? EDITORIAL_TOKENS.colors.apricotBorder
              : EDITORIAL_TOKENS.colors.border
          }
          initial={reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: reducedMotion ? 0 : 0.2, ease: "easeOut" }}
        >
          <Flex align="flex-start" gap={2.5}>
            <Flex
              w="42px"
              h="42px"
              borderRadius="10px"
              bg={EDITORIAL_TOKENS.colors.aubergine}
              border="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.aubergineBorder}
              align="center"
              justify="center"
              overflow="hidden"
              flexShrink={0}
            >
              <JawaMascot
                mood={mascotMood}
                size={38}
                showBadge={false}
                ariaLabel={`Jawa reading recap companion (${mascotMood})`}
              />
            </Flex>

            <Box flex={1} minW={0}>
              <Flex align="center" justify="space-between" gap={2} mb={0.5}>
                <HStack spacing={1.5} flexWrap="wrap">
                  <Text
                    fontSize="11px"
                    fontWeight={700}
                    color={
                      isRateLimited
                        ? EDITORIAL_TOKENS.colors.apricotInk
                        : EDITORIAL_TOKENS.colors.accent
                    }
                    letterSpacing="0.02em"
                  >
                    {isRateLimited ? "Uttini!" : "Previously On\u2026"}
                  </Text>
                  {(() => {
                    const hasPages =
                      typeof recap.pagesRead === "number" && recap.pagesRead > 0;
                    const hasTotal =
                      typeof recap.totalPages === "number" && recap.totalPages > 0;
                    const pct =
                      typeof recap.progressPercent === "number"
                        ? Math.round(recap.progressPercent)
                        : recap.progressBucket;

                    let badgeLabel: string | null = null;
                    if (hasPages && hasTotal && typeof pct === "number") {
                      badgeLabel = `p. ${recap.pagesRead} · ${pct}%`;
                    } else if (hasPages) {
                      badgeLabel = `p. ${recap.pagesRead}`;
                    } else if (typeof pct === "number") {
                      badgeLabel = `${pct}%`;
                    }

                    if (!badgeLabel) return null;
                    return (
                      <Badge
                        fontSize="9px"
                        px={1.5}
                        py={0}
                        borderRadius="full"
                        bg={EDITORIAL_TOKENS.colors.accentSoft}
                        color={EDITORIAL_TOKENS.colors.accent}
                        textTransform="none"
                        fontWeight={600}
                        title={
                          typeof recap.progressBucket === "number"
                            ? `Spoiler-safe cache bucket: ${recap.progressBucket}%`
                            : undefined
                        }
                      >
                        {badgeLabel}
                      </Badge>
                    );
                  })()}
                  {recap.status !== "searching" && (
                    <SourceTransparencyPill
                      source={
                        recap.fallback
                          ? "Your Firestore shelf"
                          : recap.cached
                          ? "AI summary / cached"
                          : "AI summary"
                      }
                    />
                  )}
                </HStack>

                <IconButton
                  aria-label="Dismiss recap"
                  icon={<Icon as={FiX} boxSize={3} />}
                  size="xs"
                  variant="ghost"
                  minW="20px"
                  h="20px"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  onClick={onDismiss}
                />
              </Flex>

              {recap.status === "searching" ? (
                <Text
                  fontSize="xs"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  fontStyle="italic"
                >
                  Gathering a spoiler-free refresher&hellip;
                </Text>
              ) : (
                <>
                  {recap.message && (
                    <Text
                      fontSize="11px"
                      fontWeight={600}
                      color={
                        isRateLimited
                          ? EDITORIAL_TOKENS.colors.apricotInk
                          : EDITORIAL_TOKENS.colors.inkMuted
                      }
                      mb={1}
                    >
                      {recap.message}
                    </Text>
                  )}
                  {recap.text && (
                    <Text
                      fontFamily={EDITORIAL_TOKENS.fonts.serif}
                      fontSize="xs"
                      lineHeight="1.55"
                      color={EDITORIAL_TOKENS.colors.ink}
                      fontWeight={recap.bullets && recap.bullets.length > 0 ? 600 : 400}
                    >
                      {recap.text}
                    </Text>
                  )}
                  {recap.bullets && recap.bullets.length > 0 && (
                    <Box as="ul" mt={1.5} pl={0} listStyleType="none" display="flex" flexDirection="column" gap={1}>
                      {recap.bullets.map((beat, idx) => (
                        <Flex as="li" key={idx} align="flex-start" gap={2}>
                          <Box
                            mt="6px"
                            w="5px"
                            h="5px"
                            borderRadius="full"
                            bg={EDITORIAL_TOKENS.colors.accent}
                            flexShrink={0}
                          />
                          <Text
                            fontSize="xs"
                            lineHeight="1.45"
                            color={EDITORIAL_TOKENS.colors.inkMuted}
                          >
                            {beat}
                          </Text>
                        </Flex>
                      ))}
                    </Box>
                  )}
                </>
              )}
            </Box>
          </Flex>
        </MotionBox>
      )}
    </AnimatePresence>
  );
}
