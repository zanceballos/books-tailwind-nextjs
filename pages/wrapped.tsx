import React, { useEffect, useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { Box, Button, Flex, Heading, Skeleton, Stack, Text } from "@chakra-ui/react";
import { useAuth } from "../service/AuthService";
import { SeoHead } from "../components/Global/SeoHead";
import { JawaMascot } from "../components/mascots/JawaMascot";
import { WrappedDeckView } from "../components/Wrapped/WrappedDeckView";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import type { WrappedPeriod, WrappedTone } from "../lib/wrappedBuilder";

export default function WrappedPage() {
  const router = useRouter();
  const { currentUser, authLoading } = useAuth();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const rawPeriod = typeof router.query.period === "string" ? router.query.period : "week";
  const initialPeriod: WrappedPeriod =
    rawPeriod === "month" || rawPeriod === "year" ? rawPeriod : "week";
  const initialPeriodKey =
    typeof router.query.key === "string" ? router.query.key : undefined;
  const initialTone: WrappedTone =
    router.query.tone === "roast" ? "roast" : "nice";
  const initialView =
    router.query.view === "receipt" || router.query.view === "ledger"
      ? "receipt"
      : router.query.view === "grid"
      ? "grid"
      : "deck";
  const rawSlide = typeof router.query.slide === "string" ? Number.parseInt(router.query.slide, 10) : NaN;
  const initialSlide = Number.isFinite(rawSlide) && rawSlide >= 0 ? rawSlide : 0;

  return (
    <>
      <SeoHead
        title="Reading Wrapped · JawaShelf"
        description="Your editorial reading chapters with spine-width shelf gauge, rabbit-hole ratio, genre drift, and printable Ex-Libris borrow ledger."
        canonicalPath="/wrapped"
      />

      {!mounted || authLoading ? (
        <Flex
          direction="column"
          align="center"
          justify="center"
          minH="58vh"
          px={4}
          py={12}
        >
          <Stack spacing={4} align="center" w="100%" maxW="360px">
            <Skeleton height="20px" w="140px" borderRadius="full" />
            <Skeleton height="280px" w="100%" borderRadius="20px" />
          </Stack>
        </Flex>
      ) : !currentUser ? (
        <Flex
          direction="column"
          align="center"
          justify="center"
          minH="62vh"
          px={4}
          py={12}
        >
          <Box
            w="100%"
            maxW="460px"
            textAlign="center"
            p={{ base: 7, md: 10 }}
            borderRadius="24px"
            bg="linear-gradient(155deg, #FAF3F7 0%, #F2E6EF 60%, #F6ECE6 100%)"
            sx={{
              ".dark &": {
                bg: "linear-gradient(155deg, #211825 0%, #2C1F31 60%, #241A26 100%)",
              },
            }}
            border="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.borderStrong}
            boxShadow={EDITORIAL_TOKENS.shadows.card}
          >
            <Flex justify="center" mb={4}>
              <Flex
                w="84px"
                h="84px"
                borderRadius="full"
                bg={EDITORIAL_TOKENS.colors.aubergine}
                border="1px solid"
                borderColor={EDITORIAL_TOKENS.colors.aubergineBorder}
                align="center"
                justify="center"
              >
                <JawaMascot mood="idle" size={66} showBadge={false} />
              </Flex>
            </Flex>

            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.mono}
              fontSize="10px"
              fontWeight={700}
              letterSpacing="0.12em"
              textTransform="uppercase"
              color={EDITORIAL_TOKENS.colors.accent}
              mb={2}
            >
              Ex-Libris · Members Only
            </Text>

            <Heading
              as="h1"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize={{ base: "2xl", md: "3xl" }}
              fontWeight={600}
              color={EDITORIAL_TOKENS.colors.ink}
              lineHeight="1.15"
              mb={3}
            >
              Your private reading Ex-Libris
            </Heading>

            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.serif}
              fontSize="sm"
              lineHeight="1.7"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              mb={7}
            >
              Every chapter, peak reading hour, spine ratio, and borrow ledger is
              built strictly from your signed-in shelves and activity.
            </Text>

            <Stack spacing={3} align="center">
              <Button
                as={NextLink}
                href="/account/login?next=%2Fwrapped"
                variant="editorial"
                size="md"
                borderRadius="full"
                px={7}
                minH="44px"
                w={{ base: "100%", sm: "auto" }}
              >
                Sign in to unlock your Ex-Libris
              </Button>
              <Button
                as={NextLink}
                href="/explore"
                variant="link"
                size="xs"
                color={EDITORIAL_TOKENS.colors.inkMuted}
                _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
              >
                Back to Explore →
              </Button>
            </Stack>
          </Box>
        </Flex>
      ) : (
        <WrappedDeckView
          initialPeriod={initialPeriod}
          initialPeriodKey={initialPeriodKey}
          initialTone={initialTone}
          initialView={initialView}
          initialSlide={initialSlide}
        />
      )}
    </>
  );
}
