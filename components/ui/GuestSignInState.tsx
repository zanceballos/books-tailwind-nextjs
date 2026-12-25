import React from "react";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  Text,
} from "@chakra-ui/react";
import { FiLogIn, FiUserPlus } from "react-icons/fi";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookifyOwl } from "../mascots/BookifyOwl";
import { FloatingIllustration } from "../motion/MotionPrimitives";

export interface GuestSignInStateProps {
  title: string;
  description: string;
  eyebrow?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}

/**
 * Calm Bookify Owl empty/sign-in state shown to unauthenticated visitors
 * on personal library routes (/bookshelves, /favourites, /schedule).
 */
export function GuestSignInState({
  title,
  description,
  eyebrow = "Cloud Synced Library",
  secondaryHref = "/explore",
  secondaryLabel = "Explore Books",
}: GuestSignInStateProps) {
  const router = useRouter();
  const currentPath =
    typeof router.asPath === "string" &&
    router.asPath.startsWith("/") &&
    !router.asPath.startsWith("/account")
      ? router.asPath
      : null;

  const loginHref = currentPath
    ? `/account/login?next=${encodeURIComponent(currentPath)}`
    : "/account/login";

  return (
    <Flex
      direction="column"
      align="center"
      justify="center"
      textAlign="center"
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="24px"
      boxShadow={EDITORIAL_TOKENS.shadows.card}
      py={{ base: 12, md: 16 }}
      px={{ base: 6, md: 10 }}
      my={2}
    >
      <FloatingIllustration amplitude={5} duration={5.2} mb={4}>
        <BookifyOwl variant="reading" size={184} />
      </FloatingIllustration>

      <Text
        fontSize="11px"
        fontWeight={600}
        letterSpacing="0.08em"
        textTransform="uppercase"
        color={EDITORIAL_TOKENS.colors.accent}
        mb={2}
      >
        {eyebrow}
      </Text>

      <Heading
        as="h1"
        fontFamily={EDITORIAL_TOKENS.fonts.display}
        fontSize={{ base: "2xl", md: "3xl" }}
        color={EDITORIAL_TOKENS.colors.ink}
        maxW="520px"
        mb={2.5}
      >
        {title}
      </Heading>

      <Text
        fontFamily={EDITORIAL_TOKENS.fonts.serif}
        fontSize={{ base: "sm", md: "md" }}
        lineHeight="1.75"
        color={EDITORIAL_TOKENS.colors.inkMuted}
        maxW="480px"
        mb={7}
      >
        {description}
      </Text>

      <HStack spacing={3} flexWrap="wrap" justify="center">
        <Button
          as={NextLink}
          href={loginHref}
          variant="editorial"
          size="md"
          px={6}
          leftIcon={<Icon as={FiLogIn} boxSize={4} />}
        >
          Sign In
        </Button>

        <Button
          as={NextLink}
          href="/account/register"
          variant="editorialOutline"
          size="md"
          px={5}
          leftIcon={<Icon as={FiUserPlus} boxSize={4} />}
        >
          Create Account
        </Button>
      </HStack>

      <Box mt={5}>
        <Button
          as={NextLink}
          href={secondaryHref}
          variant="link"
          size="xs"
          color={EDITORIAL_TOKENS.colors.inkMuted}
          _hover={{ color: EDITORIAL_TOKENS.colors.accent }}
        >
          {secondaryLabel} →
        </Button>
      </Box>
    </Flex>
  );
}

export default GuestSignInState;
