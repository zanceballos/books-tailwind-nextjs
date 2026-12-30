import React, { useEffect, useState, type ReactNode } from "react";
import {
  Box,
  Flex,
  Heading,
  HStack,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookifyOwl } from "../mascots/BookifyOwl";
import { FloatingIllustration } from "../motion/MotionPrimitives";

export interface EditorialAuthLayoutProps {
  title: string;
  subtitle: string;
  quote?: string;
  quoteAuthor?: string;
  children: ReactNode;
}

const LITERARY_QUOTES = [
  {
    text: "There is no friend as loyal as a book.",
    author: "Ernest Hemingway",
  },
  {
    text: "A room without books is like a body without a soul.",
    author: "Marcus Tullius Cicero",
  },
  {
    text: "Books are a uniquely portable magic.",
    author: "Stephen King",
  },
  {
    text: "One glance at a book and you hear the voice of another person, perhaps someone dead for a thousand years.",
    author: "Carl Sagan",
  },
];

const MotionBox = motion(Box);

export function EditorialAuthLayout({
  title,
  subtitle,
  quote,
  quoteAuthor,
  children,
}: EditorialAuthLayoutProps) {
  const osReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const prefersReduced = mounted && Boolean(osReduced);
  const quotes = quote
    ? [{ text: quote, author: quoteAuthor || "JawaShelf" }, ...LITERARY_QUOTES]
    : LITERARY_QUOTES;

  const [quoteIdx, setQuoteIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % quotes.length);
    }, 6800);
    return () => clearInterval(interval);
  }, [quotes.length]);

  const activeQuote = quotes[quoteIdx];

  return (
    <Flex
      minH={{ base: "auto", md: "calc(100vh - 140px)" }}
      align="center"
      justify="center"
      py={{ base: 4, md: 8 }}
    >
      <SimpleGrid
        columns={{ base: 1, lg: 12 }}
        w="100%"
        maxW="980px"
        bg={EDITORIAL_TOKENS.colors.surfaceElevated}
        border="1px solid"
        borderColor={EDITORIAL_TOKENS.colors.border}
        borderRadius="24px"
        overflow="hidden"
        boxShadow={EDITORIAL_TOKENS.shadows.card}
      >
        {/* Left Cozy Reading Illustration & Rotating Literary Quote Panel */}
        <Flex
          gridColumn={{ lg: "span 5" }}
          display={{ base: "none", lg: "flex" }}
          direction="column"
          justify="space-between"
          bg={EDITORIAL_TOKENS.colors.surface}
          borderRight="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
          p={8}
          position="relative"
          bgImage="radial-gradient(var(--editorial-dot-pattern) 1px, transparent 0)"
          bgSize="8px 8px"
        >
          <HStack spacing={2.5}>
            <BookifyOwl variant="emblem" size={34} ariaLabel="JawaShelf logo" />
            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontWeight={700}
              fontSize="xl"
              color={EDITORIAL_TOKENS.colors.ink}
            >
              JawaShelf
            </Text>
          </HStack>

          <Flex justify="center" my={3}>
            <FloatingIllustration amplitude={5} duration={5.4}>
              <BookifyOwl variant="reading" size={214} />
            </FloatingIllustration>
          </Flex>

          <Box
            borderTop="1px solid"
            borderBottom="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.borderStrong}
            py={4}
            minH="124px"
            display="flex"
            flexDirection="column"
            justifyContent="center"
          >
            <AnimatePresence mode="wait">
              <MotionBox
                key={activeQuote.text}
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.3 }}
              >
                <Text
                  fontFamily={EDITORIAL_TOKENS.fonts.serif}
                  fontStyle="italic"
                  fontSize="sm"
                  lineHeight="1.75"
                  color={EDITORIAL_TOKENS.colors.ink}
                >
                  &ldquo;{activeQuote.text}&rdquo;
                </Text>
                <Text
                  fontSize="11px"
                  fontWeight={600}
                  letterSpacing="0.06em"
                  textTransform="uppercase"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  mt={3}
                >
                  {activeQuote.author}
                </Text>
              </MotionBox>
            </AnimatePresence>
          </Box>
        </Flex>

        {/* Right Form Surface */}
        <Stack
          gridColumn={{ lg: "span 7" }}
          spacing={6}
          p={{ base: 6, md: 10 }}
          justify="center"
        >
          <Box>
            <Heading
              as="h1"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize={{ base: "2xl", md: "3xl" }}
              color={EDITORIAL_TOKENS.colors.ink}
            >
              {title}
            </Heading>
            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.serif}
              fontSize="sm"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              mt={1.5}
            >
              {subtitle}
            </Text>
          </Box>

          {children}
        </Stack>
      </SimpleGrid>
    </Flex>
  );
}

export default EditorialAuthLayout;
