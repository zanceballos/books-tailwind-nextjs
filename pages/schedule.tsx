import React from "react";
import Head from "next/head";
import NextLink from "next/link";
import {
  Box,
  Button,
  Flex,
  Heading,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useReaderStore } from "../hooks/useReaderStore";
import { useAuth } from "../service/AuthService";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import { ScheduleReadingWidget } from "../components/BookUI/ScheduleReadingWidget";
import CurrentlyReadingCard from "../components/Home/CurrentlyReadingCard";
import { BookifyOwl } from "../components/mascots/BookifyOwl";
import {
  FadeInSection,
  FloatingIllustration,
} from "../components/motion/MotionPrimitives";
import { GuestSignInState } from "../components/ui/GuestSignInState";

export default function ReadingSchedulePage() {
  const { currentUser, authLoading } = useAuth();
  const {
    isSyncing,
    streaks,
    shelfCounts,
    totalPagesLogged,
    dailyPagesPace,
    notes,
  } = useReaderStore();

  if (authLoading) {
    return (
      <>
        <Head>
          <title>Reading Schedule · JawaShelf</title>
        </Head>
        <Stack spacing={6}>
          <Skeleton h="42px" w="280px" borderRadius="10px" />
          <Skeleton h="96px" borderRadius="16px" />
          <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
            <Skeleton h="240px" borderRadius="16px" />
            <Skeleton h="240px" borderRadius="16px" />
          </SimpleGrid>
        </Stack>
      </>
    );
  }

  if (!currentUser) {
    return (
      <>
        <Head>
          <title>Reading Schedule · JawaShelf</title>
        </Head>
        <GuestSignInState
          eyebrow="Reading Schedule & Streaks"
          title="Keep your reading rhythm synced across devices"
          description="Sign in to set a daily reading goal, check off your Sun–Sat reading sessions, and carry your streaks everywhere you read."
        />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Reading Schedule · JawaShelf</title>
      </Head>

      <Stack spacing={8}>
        <Flex
          direction={{ base: "column", md: "row" }}
          align={{ base: "flex-start", md: "flex-end" }}
          justify="space-between"
          gap={4}
        >
          <Box>
            <Heading
              as="h1"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize={{ base: "2xl", md: "4xl" }}
              color={EDITORIAL_TOKENS.colors.ink}
            >
              Reading Schedule &amp; Habits
            </Heading>
            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.serif}
              fontSize="md"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              mt={1.5}
            >
              Build a calm daily reading habit at ~{dailyPagesPace} pages/day,
              automatically synced in real time across your devices.
            </Text>
          </Box>
        </Flex>

        {/* Flat Hairline-Ruled Typographic Summary Strip */}
        <SimpleGrid
          columns={{ base: 2, md: 4 }}
          spacing={{ base: 5, md: 8 }}
          py={5}
          borderTop="1px solid"
          borderBottom="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
        >
          {[
            {
              label: "Current Day Streak",
              value: `${streaks.currentDayStreak} days`,
            },
            {
              label: "Longest Streak",
              value: `${streaks.longestDayStreak} days`,
            },
            {
              label: "Pages Logged",
              value: totalPagesLogged.toLocaleString(),
            },
            {
              label: "Saved Notes & Quotes",
              value: String(notes.length),
            },
          ].map((stat) => (
            <Box key={stat.label}>
              <Text
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize={{ base: "2xl", md: "3xl" }}
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.ink}
                lineHeight="1.1"
              >
                {isSyncing ? "…" : stat.value}
              </Text>
              <Text
                fontSize="xs"
                color={EDITORIAL_TOKENS.colors.inkMuted}
                mt={1}
              >
                {stat.label}
              </Text>
            </Box>
          ))}
        </SimpleGrid>

        {/* Interactive Schedule + Active Book */}
        <FadeInSection>
          <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
            <ScheduleReadingWidget />
            <CurrentlyReadingCard />
          </SimpleGrid>
        </FadeInSection>

        {!isSyncing && streaks.longestDayStreak === 0 && (
          <FadeInSection>
            <Flex
              direction={{ base: "column", md: "row" }}
              align="center"
              gap={6}
              borderTop="1px solid"
              borderBottom="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
              py={6}
            >
              <FloatingIllustration amplitude={4} duration={5.2}>
                <BookifyOwl variant="reading" size={156} />
              </FloatingIllustration>
              <Box textAlign={{ base: "center", md: "left" }}>
                <Heading
                  as="h2"
                  fontFamily={EDITORIAL_TOKENS.fonts.display}
                  fontSize="xl"
                  color={EDITORIAL_TOKENS.colors.ink}
                  mb={1.5}
                >
                  Start your first reading streak today
                </Heading>
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.serif}
                  fontSize="sm"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  maxW="520px"
                  lineHeight="1.7"
                >
                  Tap today&apos;s day pill above after a reading session, even
                  if it is just ten quiet pages before bed. Small daily habits
                  add up quickly.
                </Text>
              </Box>
            </Flex>
          </FadeInSection>
        )}

        {/* Quiet Link to Shelves */}
        <Flex
          borderTop="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
          pt={5}
          align={{ base: "flex-start", sm: "center" }}
          justify="space-between"
          direction={{ base: "column", sm: "row" }}
          gap={3}
        >
          <Box>
            <Text fontWeight={600} color={EDITORIAL_TOKENS.colors.ink}>
              {shelfCounts.total} books across your synced shelves
            </Text>
            <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted}>
              {shelfCounts.reading} reading · {shelfCounts["want-to-read"]} want
              to read · {shelfCounts.finished} finished
            </Text>
          </Box>
          <Button
            as={NextLink}
            href="/bookshelves/all"
            size="sm"
            variant="editorial"
          >
            Open My Library
          </Button>
        </Flex>
      </Stack>
    </>
  );
}
