import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Divider,
  Flex,
  Heading,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import { EDITORIAL_TOKENS } from "../theme/editorialTheme";
import { JawaMascot } from "./mascots/JawaMascot";
import { FloatingIllustration } from "./motion/MotionPrimitives";
import { EditorialModalShell } from "./ui/ConfirmModal";

export interface UnderDevelopmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional feature name for feature-specific WIP triggers */
  featureName?: string;
  /** Optional short explanation for feature-specific mode */
  description?: string;
}

const READY_NOW = [
  "Verified Google Books discovery & 2:3 cover curation",
  "Jawa AI mood search & spoiler-free book insights",
  "Cloud-synced shelves, progress tracking & weekly schedule",
  "Quotes & margin notes synced in real time via Firestore",
];

const COMING_SOON = [
  "Reading Friends activity feed & shared notes",
  "Audio sample previews & companion soundtracks",
  "Annual reading year-in-review reflections",
];

/**
 * Warm editorial modal built on EditorialModalShell for site-wide revival
 * transparency or feature-specific WIP triggers.
 */
export function UnderDevelopmentModal({
  isOpen,
  onClose,
  featureName,
  description,
}: UnderDevelopmentModalProps) {
  const isFeatureMode = Boolean(featureName);

  return (
    <EditorialModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="bookify-wip-title"
      maxW={isFeatureMode ? "460px" : "560px"}
    >
      {/* Illustrated Jawa Workshop Header Band */}
      <Flex
        direction="column"
        align="center"
        bg={EDITORIAL_TOKENS.colors.aubergine}
        borderBottom="1px solid"
        borderColor={EDITORIAL_TOKENS.colors.aubergineBorder}
        pt={6}
        pb={4}
        px={6}
      >
        <FloatingIllustration amplitude={5} duration={4.6}>
          <JawaMascot mood="excited" size={140} />
        </FloatingIllustration>
        <Text
          mt={2}
          fontSize="11px"
          fontWeight={600}
          letterSpacing="0.06em"
          color={EDITORIAL_TOKENS.colors.apricot}
        >
          {isFeatureMode
            ? "Sandcrawler Workshop · In Progress"
            : "Sandcrawler Workshop · Active Revival"}
        </Text>
      </Flex>

      <Stack spacing={4} p={{ base: 5, md: 7 }}>
        <Box textAlign="center">
          <Heading
            id="bookify-wip-title"
            as="h2"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize={{ base: "xl", md: "2xl" }}
            color={EDITORIAL_TOKENS.colors.ink}
          >
            {isFeatureMode
              ? `${featureName} is being crafted`
              : "Welcome to the revived Bookify"}
          </Heading>

          <Text
            fontFamily={EDITORIAL_TOKENS.fonts.serif}
            fontSize="sm"
            lineHeight="1.75"
            color={EDITORIAL_TOKENS.colors.inkMuted}
            mt={2}
          >
            {isFeatureMode
              ? description ||
                `Uttini! The Jawas are still welding ${featureName} onto the Sandcrawler so it feels just as calm and tactile as the rest of your reading room.`
              : "Uttini! The Jawas are still welding new features onto the Sandcrawler. Most core reading tools, verified covers, and Jawa AI mood curation are ready to enjoy today."}
          </Text>
        </Box>

        {!isFeatureMode && (
          <>
            <Divider borderColor={EDITORIAL_TOKENS.colors.border} />
            <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={5} py={1}>
              <Box>
                <Text
                  fontSize="11px"
                  fontWeight={700}
                  letterSpacing="0.06em"
                  textTransform="uppercase"
                  color={EDITORIAL_TOKENS.colors.sage}
                  mb={2}
                >
                  Ready Now
                </Text>
                <Stack spacing={1.5}>
                  {READY_NOW.map((item) => (
                    <Text
                      key={item}
                      fontSize="xs"
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      lineHeight="1.55"
                    >
                      · {item}
                    </Text>
                  ))}
                </Stack>
              </Box>

              <Box>
                <Text
                  fontSize="11px"
                  fontWeight={700}
                  letterSpacing="0.06em"
                  textTransform="uppercase"
                  color={EDITORIAL_TOKENS.colors.apricot}
                  mb={2}
                >
                  Coming Soon
                </Text>
                <Stack spacing={1.5}>
                  {COMING_SOON.map((item) => (
                    <Text
                      key={item}
                      fontSize="xs"
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      lineHeight="1.55"
                    >
                      · {item}
                    </Text>
                  ))}
                </Stack>
              </Box>
            </SimpleGrid>
          </>
        )}

        <Button
          variant="editorial"
          size="md"
          w="100%"
          mt={1}
          onClick={onClose}
        >
          {isFeatureMode ? "Got it, back to reading" : "Got it, let me browse"}
        </Button>
      </Stack>
    </EditorialModalShell>
  );
}

const SESSION_WELCOME_KEY = "bookify:wip-welcome-dismissed:v1";

/**
 * Site-wide dismissible welcome notice shown once per browser session.
 */
export function SiteWelcomeNotice() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const seen = window.sessionStorage.getItem(SESSION_WELCOME_KEY);
      if (!seen) {
        const timer = setTimeout(() => setIsOpen(true), 450);
        return () => clearTimeout(timer);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(SESSION_WELCOME_KEY, "true");
      } catch {
        // Ignore storage errors
      }
    }
  };

  return <UnderDevelopmentModal isOpen={isOpen} onClose={handleClose} />;
}

export default UnderDevelopmentModal;
