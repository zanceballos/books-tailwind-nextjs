import React, { useState } from "react";
import NextLink from "next/link";
import { SeoHead } from "../components/Global/SeoHead";
import {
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
import { FiArrowRight, FiGithub, FiTool } from "react-icons/fi";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import { BookifyOwl } from "../components/mascots/BookifyOwl";
import { JawaMascot } from "../components/mascots/JawaMascot";
import { PersonalLibraryIllustration } from "../components/illustrations/PersonalLibraryIllustration";
import {
  FadeInSection,
  FloatingIllustration,
} from "../components/motion/MotionPrimitives";
import { UnderDevelopmentModal } from "../components/UnderDevelopmentModal";

const STORY_CHAPTERS = [
  {
    chapter: "Chapter I",
    title: "A calm sanctuary built for unhurried readers",
    body: "Modern book sites often feel like crowded marketplaces full of popups, broken thumbnails, and noisy rankings. Guided by the JawaShelf Owl, our library is imagined as a quiet reading room, pairing Fraunces display titles and Literata reading typography so every edition feels worth picking up.",
    ctaLabel: "Explore the Library",
    ctaHref: "/explore",
    mascot: "owl",
    darkStage: false,
    reverse: false,
  },
  {
    chapter: "Chapter II",
    title: "Mood-first discovery grounded in real editions",
    body: "Sometimes you do not know a title yet, only the feeling you want, like a cozy rainy-day mystery or a short philosophical novel. Our playful Jawa AI mascot scavenges the archives on your behalf, translating moods into focused Google Books queries and spoiler-free notes verified against live catalog metadata.",
    ctaLabel: "Try Jawa AI Mood Search",
    ctaHref: "/explore?mode=vibe",
    mascot: "jawa",
    darkStage: true,
    reverse: true,
  },
  {
    chapter: "Chapter III",
    title: "Shelves, daily goals, and margin notes that belong to you",
    body: "Track what you are currently reading, estimate finish dates from your daily pace, check off weekly reading sessions, and collect favorite passages in one place. Everything saves privately in your browser with portable JSON backup, plus optional cloud bookshelves when you sign in.",
    ctaLabel: "Open Reading Schedule",
    ctaHref: "/schedule",
    mascot: "sanctum",
    darkStage: false,
    reverse: false,
  },
];

export default function AboutPage() {
  const [statusOpen, setStatusOpen] = useState(false);

  return (
    <>
      <SeoHead
        title="About — JawaShelf"
        description="Learn how JawaShelf combines Google Books, Cloud Firestore shelves, and AI reading companions."
        canonicalPath="/About"
      />

      <Stack spacing={10} maxW="1000px" mx="auto">
        {/* Opening Editorial Statement */}
        <FadeInSection>
          <Box pb={8} borderBottom="1px solid" borderColor={EDITORIAL_TOKENS.colors.border}>
            <Heading
              as="h1"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize={{ base: "3xl", md: "5xl" }}
              lineHeight="1.1"
              color={EDITORIAL_TOKENS.colors.ink}
              maxW="760px"
            >
              A quieter, warmer home for discovering what to read next.
            </Heading>
            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.serif}
              fontSize={{ base: "md", md: "lg" }}
              lineHeight="1.85"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              mt={5}
              maxW="680px"
            >
              JawaShelf brings together the breadth of the Google Books catalog,
              Jawa AI literary curation, and calm personal reading tools. Every
              detail is shaped to help you spend less time scrolling and more
              time lost in a great book.
            </Text>

            <HStack spacing={3} mt={7} flexWrap="wrap">
              <Button
                as={NextLink}
                href="/explore"
                variant="editorial"
                rightIcon={<Icon as={FiArrowRight} />}
              >
                Explore Library
              </Button>
              <Button
                variant="editorialOutline"
                leftIcon={<Icon as={FiTool} boxSize={3.5} />}
                onClick={() => setStatusOpen(true)}
              >
                What&apos;s Ready &amp; Coming Soon
              </Button>
            </HStack>
          </Box>
        </FadeInSection>

        {/* Alternating Storytelling Chapters Separated by Generous Whitespace & Hairline Rules */}
        <Stack spacing={10}>
          {STORY_CHAPTERS.map((chapter, idx) => (
            <FadeInSection key={chapter.title} delay={idx * 0.06}>
              <SimpleGrid
                columns={{ base: 1, lg: 12 }}
                spacing={{ base: 6, lg: 10 }}
                alignItems="center"
                pb={10}
                borderBottom="1px solid"
                borderColor={EDITORIAL_TOKENS.colors.border}
              >
                {/* Mascot Illustration Panel */}
                <Flex
                  gridColumn={{ lg: "span 5" }}
                  order={{ base: 1, lg: chapter.reverse ? 2 : 1 }}
                  justify="center"
                  align="center"
                  bg={
                    chapter.darkStage
                      ? EDITORIAL_TOKENS.colors.aubergine
                      : EDITORIAL_TOKENS.colors.surface
                  }
                  borderRadius="18px"
                  p={{ base: 5, md: 7 }}
                  border="1px solid"
                  borderColor={
                    chapter.darkStage
                      ? EDITORIAL_TOKENS.colors.aubergineBorder
                      : EDITORIAL_TOKENS.colors.border
                  }
                >
                  <FloatingIllustration amplitude={6} duration={5 + idx * 0.6}>
                    {chapter.mascot === "jawa" ? (
                      <JawaMascot mood="excited" size={186} />
                    ) : chapter.mascot === "sanctum" ? (
                      <PersonalLibraryIllustration size={256} />
                    ) : (
                      <BookifyOwl variant="reading" size={215} />
                    )}
                  </FloatingIllustration>
                </Flex>

                {/* Story Copy */}
                <Stack
                  gridColumn={{ lg: "span 7" }}
                  order={{ base: 2, lg: chapter.reverse ? 1 : 2 }}
                  spacing={3.5}
                >
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.serif}
                    fontStyle="italic"
                    fontSize="sm"
                    color={EDITORIAL_TOKENS.colors.accent}
                  >
                    {chapter.chapter}
                  </Text>

                  <Heading
                    as="h2"
                    fontFamily={EDITORIAL_TOKENS.fonts.display}
                    fontSize={{ base: "2xl", md: "3xl" }}
                    lineHeight="1.18"
                    color={EDITORIAL_TOKENS.colors.ink}
                  >
                    {chapter.title}
                  </Heading>

                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.serif}
                    fontSize="15px"
                    lineHeight="1.85"
                    color={EDITORIAL_TOKENS.colors.inkMuted}
                  >
                    {chapter.body}
                  </Text>

                  <Box pt={1}>
                    <Button
                      as={NextLink}
                      href={chapter.ctaHref}
                      size="sm"
                      variant="editorialSoft"
                      rightIcon={<Icon as={FiArrowRight} boxSize={3.5} />}
                    >
                      {chapter.ctaLabel}
                    </Button>
                  </Box>
                </Stack>
              </SimpleGrid>
            </FadeInSection>
          ))}
        </Stack>

        {/* Colophon & Credits */}
        <FadeInSection>
          <Box pb={4}>
            <Heading
              as="h2"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize="xl"
              mb={2}
              color={EDITORIAL_TOKENS.colors.ink}
            >
              Built with Craft
            </Heading>
            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.serif}
              fontSize="sm"
              lineHeight="1.75"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              mb={5}
              maxW="680px"
            >
              Crafted with Next.js, TypeScript, Chakra UI, Framer Motion, Google
              Books API v1, Open Library Covers, resilient multi-provider AI
              (Groq, OpenRouter &amp; Cloudflare Workers AI), and Firebase for
              optional cloud shelf synchronization.
            </Text>

            <Flex
              direction={{ base: "column", sm: "row" }}
              align={{ base: "flex-start", sm: "center" }}
              justify="space-between"
              gap={4}
              pt={4}
              borderTop="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
            >
              <Text
                fontSize="sm"
                fontWeight={600}
                color={EDITORIAL_TOKENS.colors.ink}
              >
                JawaShelf Editorial Edition
              </Text>

              <HStack spacing={3} flexWrap="wrap">
                <Button
                  as="a"
                  href="https://github.com/zanceballos/"
                  target="_blank"
                  rel="noopener noreferrer"
                  size="sm"
                  variant="editorialOutline"
                  leftIcon={<Icon as={FiGithub} />}
                >
                  @zanceballos
                </Button>
                <Button
                  as={NextLink}
                  href="/explore?mode=vibe"
                  size="sm"
                  variant="editorialSoft"
                >
                  Ask Jawa AI
                </Button>
                <Button
                  as={NextLink}
                  href="/schedule"
                  size="sm"
                  variant="editorialOutline"
                >
                  Schedule
                </Button>
              </HStack>
            </Flex>
          </Box>
        </FadeInSection>
      </Stack>

      <UnderDevelopmentModal
        isOpen={statusOpen}
        onClose={() => setStatusOpen(false)}
      />
    </>
  );
}
