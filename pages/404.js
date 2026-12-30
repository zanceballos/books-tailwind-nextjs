import React from "react";
import Head from "next/head";
import NextLink from "next/link";
import { Box, Button, Flex, Heading, HStack, Icon, Text } from "@chakra-ui/react";
import { FiArrowLeft, FiCompass } from "react-icons/fi";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import { JawaMascot } from "../components/mascots/JawaMascot";
import { FadeInSection } from "../components/motion/MotionPrimitives";

/**
 * Empty arched book pedestal paired beside the confused Jawa on the 404 screen.
 */
function EmptyBookPedestal() {
  return (
    <svg
      width="112"
      height="136"
      viewBox="0 0 112 136"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Empty book pedestal"
    >
      {/* Arched parchment recess */}
      <path
        d="M16 56C16 33.9 33.9 16 56 16C78.1 16 96 33.9 96 56V110H16V56Z"
        fill={EDITORIAL_TOKENS.colors.surface}
        stroke={EDITORIAL_TOKENS.colors.borderStrong}
        strokeWidth="2"
      />
      {/* Dashed outline where the scavenged book used to sit */}
      <rect
        x="34"
        y="40"
        width="44"
        height="62"
        rx="5"
        fill={EDITORIAL_TOKENS.colors.canvas}
        stroke={EDITORIAL_TOKENS.colors.accent}
        strokeWidth="1.8"
        strokeDasharray="5 5"
      />
      <text
        x="56"
        y="76"
        textAnchor="middle"
        fill={EDITORIAL_TOKENS.colors.accent}
        fontSize="18"
        fontWeight="700"
        fontFamily="'Fraunces', Georgia, serif"
        opacity="0.7"
      >
        404
      </text>
      {/* Pedestal ledge */}
      <rect
        x="8"
        y="110"
        width="96"
        height="12"
        rx="6"
        fill={EDITORIAL_TOKENS.colors.accentSoft}
        stroke={EDITORIAL_TOKENS.colors.ink}
        strokeWidth="1.8"
      />
      <ellipse
        cx="56"
        cy="128"
        rx="44"
        ry="5"
        fill={EDITORIAL_TOKENS.colors.ink}
        opacity="0.1"
      />
    </svg>
  );
}

export default function Custom404() {
  return (
    <>
      <Head>
        <title>Uttini?! Page Scavenged | JawaShelf</title>
      </Head>
      <FadeInSection>
        <Flex
          direction="column"
          align="center"
          justify="center"
          minH="72vh"
          textAlign="center"
          px={4}
          py={8}
        >
          {/* Confused Jawa beside an empty editorial book pedestal */}
          <HStack
            spacing={{ base: 2, sm: 5 }}
            align="flex-end"
            justify="center"
            mb={6}
            px={{ base: 4, sm: 7 }}
            py={5}
            borderRadius="28px"
            bg={EDITORIAL_TOKENS.colors.surfaceElevated}
            border="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
            boxShadow={EDITORIAL_TOKENS.shadows.card}
          >
            <Box flexShrink={0}>
              <JawaMascot mood="confused" size={146} />
            </Box>
            <Box flexShrink={0} pb={1}>
              <EmptyBookPedestal />
            </Box>
          </HStack>

          <Text
            fontSize="xs"
            fontWeight={700}
            letterSpacing="0.12em"
            textTransform="uppercase"
            color={EDITORIAL_TOKENS.colors.accent}
            mb={2}
          >
            404 · Missing From the Archives
          </Text>

          <Heading
            as="h1"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize={{ base: "2xl", md: "4xl" }}
            color={EDITORIAL_TOKENS.colors.ink}
            mb={3}
          >
            Uttini?! This page was scavenged.
          </Heading>

          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.serif}
            fontSize="md"
            color={EDITORIAL_TOKENS.colors.inkMuted}
            maxW="460px"
            mb={7}
            lineHeight="1.75"
          >
            Looks like a Jawa ran off with this shelf, or the book never existed
            in our archives.
          </Text>

          <HStack spacing={3} flexWrap="wrap" justify="center">
            <Button
              as={NextLink}
              href="/"
              variant="editorial"
              leftIcon={<Icon as={FiArrowLeft} />}
            >
              Return to the Library
            </Button>
            <Button
              as={NextLink}
              href="/explore"
              variant="editorialOutline"
              leftIcon={<Icon as={FiCompass} />}
            >
              Explore Library
            </Button>
          </HStack>
        </Flex>
      </FadeInSection>
    </>
  );
}
