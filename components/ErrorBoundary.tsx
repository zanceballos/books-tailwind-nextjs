import React, { Component, type ErrorInfo, type ReactNode } from "react";
import NextLink from "next/link";
import { Box, Button, Flex, Heading, HStack, Icon, Text } from "@chakra-ui/react";
import { FiArrowLeft, FiRefreshCw } from "react-icons/fi";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import { JawaMascot } from "./mascots/JawaMascot";
import { FadeInSection } from "./motion/MotionPrimitives";

export interface JawaErrorViewProps {
  onReset?: () => void;
  statusCode?: number;
  isRateLimited?: boolean;
}

/**
 * Shared Warm Fig & Plum Jawa error surface used by the React Error Boundary,
 * `pages/500.js`, and `pages/_error.js`.
 */
export function JawaErrorView({
  onReset,
  statusCode,
  isRateLimited,
}: JawaErrorViewProps) {
  const handleRetry = () => {
    if (onReset) {
      onReset();
    } else if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  const eyebrow = isRateLimited
    ? `${statusCode || 429} · Quota Breather`
    : statusCode
    ? `${statusCode} · Sandcrawler Snag`
    : "Sandcrawler Snag";
  const heading = isRateLimited
    ? "Uttini! The Sandcrawler needs a breather."
    : "M'um m'aloo! Something jammed in the Sandcrawler.";
  const description = isRateLimited
    ? "Google Books daily or burst quota was temporarily hit. Please wait a moment and try again."
    : "Our book-scavenging droids hit a snag. Give it another try.";

  return (
    <FadeInSection>
      <Flex
        direction="column"
        align="center"
        justify="center"
        minH="70vh"
        textAlign="center"
        px={4}
        py={8}
      >
        <Box
          position="relative"
          mb={4}
          p={4}
          borderRadius="28px"
          bg={EDITORIAL_TOKENS.colors.surface}
          border="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
        >
          <JawaMascot mood={isRateLimited ? "rate_limited" : "error"} size={168} />
        </Box>

        <Text
          fontSize="xs"
          fontWeight={700}
          letterSpacing="0.12em"
          textTransform="uppercase"
          color={EDITORIAL_TOKENS.colors.accent}
          mb={2}
        >
          {eyebrow}
        </Text>

        <Heading
          as="h1"
          fontFamily={EDITORIAL_TOKENS.fonts.display}
          fontSize={{ base: "2xl", md: "4xl" }}
          color={EDITORIAL_TOKENS.colors.ink}
          maxW="600px"
          mb={3}
        >
          {heading}
        </Heading>

        <Text
          fontFamily={EDITORIAL_TOKENS.fonts.serif}
          fontSize="md"
          color={EDITORIAL_TOKENS.colors.inkMuted}
          maxW="440px"
          mb={7}
          lineHeight="1.75"
        >
          {description}
        </Text>

        <HStack spacing={3} flexWrap="wrap" justify="center">
          <Button
            variant="editorial"
            leftIcon={<Icon as={FiRefreshCw} />}
            onClick={handleRetry}
          >
            Try Again
          </Button>
          <Button
            as={NextLink}
            href="/"
            variant="editorialOutline"
            leftIcon={<Icon as={FiArrowLeft} />}
            onClick={() => {
              if (onReset) onReset();
            }}
          >
            Back to Home
          </Button>
        </HStack>
      </Flex>
    </FadeInSection>
  );
}

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Global React Error Boundary (Pages Router equivalent of `app/error.tsx`).
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("JawaShelf ErrorBoundary caught an error:", error, info);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  reset = (): void => {
    this.setState({ hasError: false });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return <JawaErrorView onReset={this.reset} />;
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
