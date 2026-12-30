import React from "react";
import NextLink from "next/link";
import {
  Avatar,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { FiHeart, FiKey, FiLayers, FiZap } from "react-icons/fi";
import { useAuth } from "../../service/AuthService";
import { useReaderStore } from "../../hooks/useReaderStore";
import { SeoHead } from "../../components/Global/SeoHead";
import { AccountWrappedVault } from "../../components/Wrapped/WrappedEntryCards";
import { ReadingDnaStrip } from "../../components/Wrapped/ReadingDnaStrip";
import { GuestSignInState } from "../../components/ui/GuestSignInState";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";

export default function AccountPage() {
  const { currentUser, changePassword } = useAuth();
  const { shelfCounts, favouriteCount, streaks, totalPagesLogged } = useReaderStore();

  if (!currentUser) {
    return (
      <>
        <SeoHead title="Account · JawaShelf" canonicalPath="/account" />
        <GuestSignInState
          eyebrow="Reader Account"
          title="Sign in to unlock your Wrapped Vault"
          description="Your reading reviews, period archives, custom shelves, and progress sync seamlessly across devices."
        />
      </>
    );
  }

  return (
    <>
      <SeoHead title="Account & Wrapped Vault · JawaShelf" canonicalPath="/account" />

      <Stack spacing={7}>
        <Flex
          direction={{ base: "column", md: "row" }}
          align={{ base: "flex-start", md: "center" }}
          justify="space-between"
          gap={4}
          pb={5}
          borderBottom="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
        >
          <HStack spacing={4}>
            <Avatar
              size="lg"
              name={currentUser.displayName || currentUser.email || "Reader"}
              src={currentUser.photoURL || undefined}
              bg={EDITORIAL_TOKENS.colors.accent}
              color={EDITORIAL_TOKENS.colors.accentInk}
            />
            <Box>
              <Heading
                as="h1"
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize={{ base: "2xl", md: "3xl" }}
              >
                {currentUser.displayName || "JawaShelf Reader"}
              </Heading>
              <Text fontSize="sm" color={EDITORIAL_TOKENS.colors.inkMuted}>
                {currentUser.email}
              </Text>
            </Box>
          </HStack>

          <HStack spacing={2} flexWrap="wrap">
            <Button
              as={NextLink}
              href="/wrapped"
              size="sm"
              variant="editorial"
              leftIcon={<Icon as={FiZap} boxSize={3.5} />}
            >
              Open Wrapped
            </Button>
            {currentUser.email && (
              <Button
                size="sm"
                variant="editorialOutline"
                leftIcon={<Icon as={FiKey} boxSize={3.5} />}
                onClick={() => changePassword(currentUser.email!)}
              >
                Reset Password
              </Button>
            )}
          </HStack>
        </Flex>

        {/* Quick Stats */}
        <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
          {[
            { label: "Shelved Books", value: String(shelfCounts.total) },
            { label: "Pages Logged", value: totalPagesLogged.toLocaleString() },
            { label: "Day Streak", value: `${streaks.currentDayStreak}d` },
            { label: "Favourites", value: String(favouriteCount) },
          ].map((stat) => (
            <Box
              key={stat.label}
              p={4}
              borderRadius="14px"
              bg={EDITORIAL_TOKENS.colors.surfaceElevated}
              border="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
            >
              <Text
                fontFamily={EDITORIAL_TOKENS.fonts.display}
                fontSize="2xl"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.ink}
              >
                {stat.value}
              </Text>
              <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted} mt={0.5}>
                {stat.label}
              </Text>
            </Box>
          ))}
        </SimpleGrid>

        {/* Deterministic 3-Word Reading DNA & Cross-Media Mood Seeds */}
        <ReadingDnaStrip />

        {/* Period Switcher + Wrapped Vault */}
        <AccountWrappedVault />

        {/* Quick Library Links */}
        <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
          <Button
            as={NextLink}
            href="/bookshelves/all"
            variant="editorialOutline"
            justifyContent="flex-start"
            h="auto"
            py={4}
            px={5}
            leftIcon={<Icon as={FiLayers} boxSize={4} />}
          >
            <Box textAlign="left">
              <Text fontSize="sm" fontWeight={600}>
                My Bookshelves
              </Text>
              <Text fontSize="xs" fontWeight={400} color={EDITORIAL_TOKENS.colors.inkMuted}>
                View shelf diagnoses and reading progress
              </Text>
            </Box>
          </Button>
          <Button
            as={NextLink}
            href="/favourites"
            variant="editorialOutline"
            justifyContent="flex-start"
            h="auto"
            py={4}
            px={5}
            leftIcon={<Icon as={FiHeart} boxSize={4} />}
          >
            <Box textAlign="left">
              <Text fontSize="sm" fontWeight={600}>
                Favourites
              </Text>
              <Text fontSize="xs" fontWeight={400} color={EDITORIAL_TOKENS.colors.inkMuted}>
                {favouriteCount} saved titles shaping your taste profile
              </Text>
            </Box>
          </Button>
        </SimpleGrid>
      </Stack>
    </>
  );
}
