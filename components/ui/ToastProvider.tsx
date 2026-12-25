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
import NextLink from "next/link";
import {
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  IconButton,
  Portal,
  Text,
  VStack,
} from "@chakra-ui/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FiX } from "react-icons/fi";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { BookifyOwl } from "../mascots/BookifyOwl";
import { JawaMascot } from "../mascots/JawaMascot";

export type EditorialToastStatus = "success" | "info" | "warning" | "error";

export interface EditorialToastAction {
  label: string;
  href?: string;
  onClick?: () => void;
}

export interface EditorialToastOptions {
  title: string;
  description?: string;
  status?: EditorialToastStatus;
  duration?: number;
  icon?: "dot" | "owl" | "jawa";
  action?: EditorialToastAction;
}

interface ToastRecord
  extends Required<
    Pick<EditorialToastOptions, "title" | "status" | "duration" | "icon">
  > {
  id: string;
  description?: string;
  action?: EditorialToastAction;
}

type ToastFn = (options: EditorialToastOptions) => string;

interface ToastContextValue {
  toast: ToastFn;
  dismiss: (id: string) => void;
  clearAll: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const MotionBox = motion(Box);

const STATUS_DOT_COLOR: Record<EditorialToastStatus, string> = {
  success: EDITORIAL_TOKENS.colors.sage,
  info: EDITORIAL_TOKENS.colors.accent,
  warning: EDITORIAL_TOKENS.colors.apricot,
  error: EDITORIAL_TOKENS.colors.danger,
};

const MAX_VISIBLE_TOASTS = 4;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const [mounted, setMounted] = useState(false);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    setMounted(true);
    const activeTimers = timersRef.current;
    return () => {
      activeTimers.forEach((timer) => clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  const dismiss = useCallback((id: string) => {
    const existing = timersRef.current.get(id);
    if (existing) {
      clearTimeout(existing);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    timersRef.current.forEach((timer) => clearTimeout(timer));
    timersRef.current.clear();
    setToasts([]);
  }, []);

  const toast = useCallback<ToastFn>(
    ({
      title,
      description,
      status = "info",
      duration = 3200,
      icon = "dot",
      action,
    }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const entry: ToastRecord = {
        id,
        title,
        description,
        status,
        duration,
        icon,
        action,
      };

      setToasts((prev) => [...prev.slice(-(MAX_VISIBLE_TOASTS - 1)), entry]);

      if (duration > 0) {
        const timer = setTimeout(() => {
          dismiss(id);
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismiss]
  );

  const value = useMemo<ToastContextValue>(
    () => ({ toast, dismiss, clearAll }),
    [toast, dismiss, clearAll]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {mounted && (
        <Portal>
          <Box
            position="fixed"
            zIndex={2000}
            pointerEvents="none"
            top={{ base: 4, md: "auto" }}
            bottom={{ base: "auto", md: 6 }}
            left={{ base: 4, md: "auto" }}
            right={{ base: 4, md: 6 }}
            w={{ base: "auto", md: "360px" }}
            maxW={{ base: "420px", md: "360px" }}
            mx={{ base: "auto", md: 0 }}
            aria-live="polite"
            aria-atomic="false"
          >
            <VStack spacing={2.5} align="stretch">
              <AnimatePresence initial={false}>
                {toasts.map((item) => (
                  <MotionBox
                    key={item.id}
                    layout
                    pointerEvents="auto"
                    role="status"
                    bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                    color={EDITORIAL_TOKENS.colors.ink}
                    border="1px solid"
                    borderColor={EDITORIAL_TOKENS.colors.border}
                    borderRadius="14px"
                    boxShadow={EDITORIAL_TOKENS.shadows.card}
                    px={4}
                    py={3}
                    initial={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, y: 12, scale: 0.97 }
                    }
                    animate={
                      prefersReduced
                        ? { opacity: 1 }
                        : { opacity: 1, y: 0, scale: 1 }
                    }
                    exit={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, y: 8, scale: 0.97 }
                    }
                    transition={{
                      type: "spring",
                      stiffness: 420,
                      damping: 32,
                    }}
                  >
                    <Flex align="flex-start" justify="space-between" gap={3}>
                      <HStack spacing={3} align="flex-start" flex={1} minW={0}>
                        {item.icon === "owl" ? (
                          <Box flexShrink={0} mt="1px">
                            <BookifyOwl variant="emblem" size={24} />
                          </Box>
                        ) : item.icon === "jawa" ? (
                          <Box flexShrink={0} mt="-2px">
                            <JawaMascot
                              mood="idle"
                              size={28}
                              showBadge={false}
                            />
                          </Box>
                        ) : (
                          <Box
                            mt="6px"
                            w="8px"
                            h="8px"
                            borderRadius="full"
                            flexShrink={0}
                            bg={STATUS_DOT_COLOR[item.status]}
                          />
                        )}

                        <Box minW={0} flex={1}>
                          <Text
                            fontFamily={EDITORIAL_TOKENS.fonts.body}
                            fontSize="sm"
                            fontWeight={600}
                            color={EDITORIAL_TOKENS.colors.ink}
                            lineHeight="1.35"
                          >
                            {item.title}
                          </Text>
                          {item.description && (
                            <Text
                              fontFamily={EDITORIAL_TOKENS.fonts.body}
                              fontSize="xs"
                              color={EDITORIAL_TOKENS.colors.inkMuted}
                              lineHeight="1.45"
                              mt={0.5}
                              noOfLines={3}
                            >
                              {item.description}
                            </Text>
                          )}
                          {item.action && (
                            <Box mt={2.5}>
                              {item.action.href ? (
                                <Button
                                  as={NextLink}
                                  href={item.action.href}
                                  size="xs"
                                  variant="editorial"
                                  onClick={() => {
                                    item.action?.onClick?.();
                                    dismiss(item.id);
                                  }}
                                >
                                  {item.action.label}
                                </Button>
                              ) : (
                                <Button
                                  size="xs"
                                  variant="editorial"
                                  onClick={() => {
                                    item.action?.onClick?.();
                                    dismiss(item.id);
                                  }}
                                >
                                  {item.action.label}
                                </Button>
                              )}
                            </Box>
                          )}
                        </Box>
                      </HStack>

                      <IconButton
                        aria-label="Dismiss notification"
                        size="xs"
                        variant="ghost"
                        isRound
                        color={EDITORIAL_TOKENS.colors.inkSubtle}
                        _hover={{
                          color: EDITORIAL_TOKENS.colors.ink,
                          bg: EDITORIAL_TOKENS.colors.surface,
                        }}
                        icon={<Icon as={FiX} boxSize={3.5} />}
                        onClick={() => dismiss(item.id)}
                      />
                    </Flex>
                  </MotionBox>
                ))}
              </AnimatePresence>
            </VStack>
          </Box>
        </Portal>
      )}
    </ToastContext.Provider>
  );
}

export function useEditorialToast(): ToastFn {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useEditorialToast must be used within a ToastProvider");
  }
  return ctx.toast;
}

export default ToastProvider;
