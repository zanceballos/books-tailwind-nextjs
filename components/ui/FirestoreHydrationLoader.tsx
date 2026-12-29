import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Flex,
  HStack,
  SimpleGrid,
  Skeleton,
  SkeletonText,
  Stack,
  Text,
} from "@chakra-ui/react";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import type { DomainHydrationState } from "../../hooks/useReaderStore";
import { JawaMascot } from "../mascots/JawaMascot";

/**
 * Delays showing a loader until `active` stays true past `delayMs`
 * so fast cached Firestore reads never flicker.
 */
export function useDelayedVisible(active: boolean, delayMs = 300): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(timer);
  }, [active, delayMs]);

  return visible;
}

export interface SyncStatusPillProps {
  state: DomainHydrationState;
  label?: string;
  onRetry?: () => void;
  delayMs?: number;
}

/**
 * Non-blocking compact sync pill for slow, stale, or errored Firestore reads
 * when cached data is already visible on screen.
 */
export function SyncStatusPill({
  state,
  label,
  onRetry,
  delayMs = 300,
}: SyncStatusPillProps) {
  const isSlowSync =
    state.status === "hydrating" || state.status === "stale";
  const showSlow = useDelayedVisible(isSlowSync, delayMs);

  if (state.status === "error") {
    return (
      <HStack
        spacing={2}
        px={3}
        py={1}
        borderRadius="full"
        bg={EDITORIAL_TOKENS.colors.surface}
        border="1px solid"
        borderColor={EDITORIAL_TOKENS.colors.borderStrong}
        role="status"
      >
        <JawaMascot
          mood={state.isQuotaOrPermissionError ? "rate_limited" : "error"}
          size={22}
          showBadge={false}
          ariaLabel="Firestore sync error indicator"
        />
        <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
          {state.isQuotaOrPermissionError
            ? "Quota/permission paused"
            : label || "Sync paused"}
        </Text>
        {onRetry && (
          <Button
            size="xs"
            variant="link"
            color={EDITORIAL_TOKENS.colors.accent}
            fontWeight={600}
            onClick={onRetry}
          >
            Retry sync
          </Button>
        )}
      </HStack>
    );
  }

  if (!showSlow || (!state.hasHydratedOnce && state.status === "hydrating")) {
    return null;
  }

  return (
    <HStack
      spacing={2}
      px={3}
      py={1}
      borderRadius="full"
      bg={EDITORIAL_TOKENS.colors.surface}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      role="status"
    >
      <JawaMascot
        mood="searching"
        size={22}
        showBadge={false}
        ariaLabel="Syncing with Cloud Firestore"
      />
      <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
        {label ||
          (state.status === "stale"
            ? "Cached copy · Syncing…"
            : "Syncing…")}
      </Text>
    </HStack>
  );
}

/**
 * Matches Favourites & Library card layout in MyLibraryView.tsx.
 */
export function LibraryCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5} aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <Flex
          key={i}
          bg={EDITORIAL_TOKENS.colors.surfaceElevated}
          border="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
          borderRadius="16px"
          p={4}
          gap={4}
          align="center"
          boxShadow={EDITORIAL_TOKENS.shadows.card}
        >
          <Skeleton
            w="76px"
            h="114px"
            borderRadius="10px"
            flexShrink={0}
          />
          <Box flex={1} minW={0}>
            <Skeleton h="18px" w="78%" borderRadius="md" mb={2} />
            <Skeleton h="12px" w="48%" borderRadius="md" mb={3} />
            <Skeleton h="6px" w="100%" borderRadius="full" mb={3} />
            <HStack spacing={2}>
              <Skeleton h="24px" w="68px" borderRadius="full" />
              <Skeleton h="24px" w="24px" borderRadius="full" />
              <Skeleton h="24px" w="24px" borderRadius="full" />
            </HStack>
          </Box>
        </Flex>
      ))}
    </SimpleGrid>
  );
}

/**
 * Matches Custom Cloud Bookshelves rows & book counts.
 */
export function CustomShelvesSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Stack
      spacing={0}
      borderTop="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      aria-busy="true"
    >
      {Array.from({ length: count }).map((_, i) => (
        <Flex
          key={i}
          align="center"
          justify="space-between"
          py={4}
          px={2}
          borderBottom="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
        >
          <Box flex={1} pr={4}>
            <Skeleton h="16px" w={`${42 + (i % 3) * 14}%`} borderRadius="md" mb={2} />
            <Skeleton h="12px" w="28%" borderRadius="md" />
          </Box>
          <HStack spacing={1.5}>
            <Skeleton h="22px" w="22px" borderRadius="md" />
            <Skeleton h="22px" w="22px" borderRadius="md" />
            <Skeleton h="22px" w="22px" borderRadius="md" />
          </HStack>
        </Flex>
      ))}
    </Stack>
  );
}

/**
 * Matches CurrentlyReadingCard.tsx cover + progress bar + footer.
 */
export function CurrentlyReadingSkeleton() {
  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="16px"
      p={{ base: 4, md: 5 }}
      boxShadow={EDITORIAL_TOKENS.shadows.card}
      h="100%"
      aria-busy="true"
    >
      <Flex gap={4} align="center">
        <Skeleton w="76px" h="114px" borderRadius="10px" flexShrink={0} />
        <Box flex={1} minW={0}>
          <Skeleton h="11px" w="36%" borderRadius="md" mb={2} />
          <Skeleton h="18px" w="75%" borderRadius="md" mb={2} />
          <Skeleton h="12px" w="48%" borderRadius="md" mb={3} />
          <Skeleton h="6px" w="100%" borderRadius="full" />
        </Box>
      </Flex>
      <Flex
        mt={4}
        pt={3}
        borderTop="1px solid"
        borderColor={EDITORIAL_TOKENS.colors.border}
        justify="space-between"
      >
        <Skeleton h="18px" w="120px" borderRadius="md" />
        <Skeleton h="24px" w="94px" borderRadius="full" />
      </Flex>
    </Box>
  );
}

/**
 * Matches ScheduleReadingWidget.tsx header + 7-day strip.
 */
export function ScheduleReadingSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="16px"
      p={compact ? { base: 4, md: 5 } : { base: 5, md: 6 }}
      boxShadow={EDITORIAL_TOKENS.shadows.card}
      h="100%"
      aria-busy="true"
    >
      <Flex justify="space-between" align="center" mb={4}>
        <Box flex={1}>
          <Skeleton h="20px" w="48%" borderRadius="md" mb={2} />
          <Skeleton h="12px" w="62%" borderRadius="md" />
        </Box>
        <Skeleton h="26px" w="68px" borderRadius="full" />
      </Flex>
      <SimpleGrid columns={7} spacing={2}>
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} h={compact ? "48px" : "60px"} borderRadius="12px" />
        ))}
      </SimpleGrid>
    </Box>
  );
}

/**
 * Matches Bookshelve.js header & grid while hydrating.
 */
export function BookshelfPageSkeleton() {
  return (
    <Stack spacing={7} aria-busy="true">
      <Flex justify="space-between">
        <Skeleton h="32px" w="140px" borderRadius="full" />
        <HStack spacing={2}>
          <Skeleton h="32px" w="100px" borderRadius="full" />
          <Skeleton h="32px" w="110px" borderRadius="full" />
        </HStack>
      </Flex>
      <Box pb={6} borderBottom="1px solid" borderColor={EDITORIAL_TOKENS.colors.border}>
        <Skeleton h="12px" w="120px" borderRadius="md" mb={2} />
        <Skeleton h="36px" w="280px" borderRadius="md" mb={3} />
        <SkeletonText noOfLines={1} skeletonHeight="14px" w="40%" />
      </Box>
      <LibraryCardsSkeleton count={4} />
    </Stack>
  );
}
