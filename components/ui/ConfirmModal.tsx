import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  IconButton,
  Portal,
  Stack,
  Text,
} from "@chakra-ui/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiX } from "react-icons/fi";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";

const MotionBox = motion(Box);

export interface EditorialModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  titleId?: string;
  maxW?: string;
  showCloseButton?: boolean;
  children: ReactNode;
}

/**
 * Shared flat editorial modal shell with soft backdrop blur, Escape dismissal,
 * and automatic Warm Fig / Deep Aubergine Light & Dark mode surfaces.
 */
export function EditorialModalShell({
  isOpen,
  onClose,
  titleId,
  maxW = "460px",
  showCloseButton = true,
  children,
}: EditorialModalShellProps) {
  const prefersReduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!mounted) return null;

  return (
    <Portal>
      <AnimatePresence>
        {isOpen && (
          <Flex
            position="fixed"
            inset={0}
            zIndex={1600}
            align="center"
            justify="center"
            p={{ base: 4, md: 6 }}
          >
            <MotionBox
              position="fixed"
              inset={0}
              bg="rgba(12, 8, 15, 0.44)"
              backdropFilter="blur(4px)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onClose}
            />

            <MotionBox
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              position="relative"
              zIndex={1}
              w="100%"
              maxW={maxW}
              maxH="90vh"
              overflowY="auto"
              bg={EDITORIAL_TOKENS.colors.surfaceElevated}
              color={EDITORIAL_TOKENS.colors.ink}
              border="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.border}
              borderRadius="20px"
              boxShadow={EDITORIAL_TOKENS.shadows.card}
              initial={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.96, y: 10 }
              }
              animate={
                prefersReduced
                  ? { opacity: 1 }
                  : { opacity: 1, scale: 1, y: 0 }
              }
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.97, y: 8 }
              }
              transition={{
                type: "spring",
                stiffness: 380,
                damping: 30,
              }}
            >
              {showCloseButton && (
                <IconButton
                  aria-label="Close dialog"
                  icon={<Icon as={FiX} boxSize={4} />}
                  size="sm"
                  isRound
                  variant="ghost"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  position="absolute"
                  top={3.5}
                  right={3.5}
                  zIndex={2}
                  _hover={{
                    bg: EDITORIAL_TOKENS.colors.surface,
                    color: EDITORIAL_TOKENS.colors.ink,
                  }}
                  onClick={onClose}
                />
              )}
              {children}
            </MotionBox>
          </Flex>
        )}
      </AnimatePresence>
    </Portal>
  );
}

export interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  return (
    <EditorialModalShell
      isOpen={isOpen}
      onClose={onCancel}
      titleId="bookify-confirm-title"
      maxW="420px"
    >
      <Stack spacing={4} p={{ base: 5, md: 6 }}>
        <Box pr={6}>
          <Heading
            id="bookify-confirm-title"
            as="h2"
            fontFamily={EDITORIAL_TOKENS.fonts.display}
            fontSize="xl"
            lineHeight="1.25"
            color={EDITORIAL_TOKENS.colors.ink}
          >
            {title}
          </Heading>
          {description && (
            <Text
              fontFamily={EDITORIAL_TOKENS.fonts.body}
              fontSize="sm"
              lineHeight="1.65"
              color={EDITORIAL_TOKENS.colors.inkMuted}
              mt={2}
            >
              {description}
            </Text>
          )}
        </Box>

        <HStack
          spacing={2.5}
          justify="flex-end"
          pt={2}
          borderTop="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
        >
          <Button size="sm" variant="editorialOutline" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            size="sm"
            variant={tone === "danger" ? "editorialDanger" : "editorial"}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </HStack>
      </Stack>
    </EditorialModalShell>
  );
}

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((nextOptions) => {
    return new Promise<boolean>((resolve) => {
      if (resolverRef.current) {
        resolverRef.current(false);
      }
      resolverRef.current = resolve;
      setOptions(nextOptions);
    });
  }, []);

  const handleResolve = useCallback((result: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setOptions(null);
    if (resolve) resolve(result);
  }, []);

  const value = useMemo(() => confirm, [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <ConfirmModal
        isOpen={Boolean(options)}
        title={options?.title || ""}
        description={options?.description}
        confirmLabel={options?.confirmLabel}
        cancelLabel={options?.cancelLabel}
        tone={options?.tone}
        onCancel={() => handleResolve(false)}
        onConfirm={() => handleResolve(true)}
      />
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error("useConfirm must be used within a ConfirmProvider");
  }
  return ctx;
}

/**
 * Clean flat inline notice replacing loud Material/Chakra Alert banners on forms.
 */
export function EditorialInlineNotice({
  message,
  tone = "error",
}: {
  message: string;
  tone?: "error" | "info" | "success";
}) {
  const dotColor =
    tone === "error"
      ? EDITORIAL_TOKENS.colors.danger
      : tone === "success"
      ? EDITORIAL_TOKENS.colors.sage
      : EDITORIAL_TOKENS.colors.accent;

  const bgColor =
    tone === "error"
      ? EDITORIAL_TOKENS.colors.dangerSoft
      : tone === "success"
      ? EDITORIAL_TOKENS.colors.sageSoft
      : EDITORIAL_TOKENS.colors.accentSoft;

  return (
    <HStack
      role="alert"
      spacing={2.5}
      align="flex-start"
      bg={bgColor}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="10px"
      px={3.5}
      py={2.5}
    >
      <Box
        mt="6px"
        w="7px"
        h="7px"
        borderRadius="full"
        flexShrink={0}
        bg={dotColor}
      />
      <Text fontSize="sm" color={EDITORIAL_TOKENS.colors.ink} lineHeight="1.5">
        {message}
      </Text>
    </HStack>
  );
}

export default ConfirmModal;
