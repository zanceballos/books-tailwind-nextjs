import React, { useState } from "react";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Icon,
  NumberDecrementStepper,
  NumberIncrementStepper,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverContent,
  PopoverTrigger,
  SimpleGrid,
  Text,
  VStack,
} from "@chakra-ui/react";
import { FiCheck, FiSliders } from "react-icons/fi";
import {
  useReaderStore,
  type ReadingGoalType,
} from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import {
  ScheduleReadingSkeleton,
  SyncStatusPill,
} from "../ui/FirestoreHydrationLoader";
import { useEditorialToast } from "../ui/ToastProvider";

export interface ScheduleReadingWidgetProps {
  compact?: boolean;
}

/**
 * Interactive Sun-Sat weekly reading schedule.
 * Lets readers configure a daily pages/minutes goal and toggle completed days.
 */
export function ScheduleReadingWidget({
  compact = false,
}: ScheduleReadingWidgetProps) {
  const {
    isAuthenticated,
    hydration,
    retrySync,
    schedule,
    currentWeek,
    streaks,
    setDailyGoal,
    toggleReadingDay,
  } = useReaderStore();
  const toast = useEditorialToast();

  const [draftType, setDraftType] = useState<ReadingGoalType>(
    schedule.goalType
  );
  const [draftTarget, setDraftTarget] = useState<number>(schedule.dailyTarget);

  const scheduleHydration = hydration.schedule;
  if (
    isAuthenticated &&
    !scheduleHydration.hasHydratedOnce &&
    scheduleHydration.status === "hydrating"
  ) {
    return <ScheduleReadingSkeleton compact={compact} />;
  }

  const handleSaveGoal = (onClose: () => void) => {
    if (!setDailyGoal(draftType, draftTarget)) {
      onClose();
      return;
    }
    toast({
      title: "Daily goal updated",
      description: `${draftTarget} ${
        draftType === "pages" ? "pages" : "minutes"
      } per day`,
      status: "success",
      duration: 2200,
    });
    onClose();
  };

  return (
    <Box
      bg={EDITORIAL_TOKENS.colors.surfaceElevated}
      border="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      borderRadius="16px"
      p={compact ? { base: 4, md: 5 } : { base: 5, md: 6 }}
      boxShadow={EDITORIAL_TOKENS.shadows.card}
      h="100%"
      display="flex"
      flexDirection="column"
      justifyContent="space-between"
    >
      <Flex align="center" justify="space-between" gap={2} mb={4}>
        <Box>
          <HStack spacing={2} flexWrap="wrap">
            <Heading
              as="h3"
              fontFamily={EDITORIAL_TOKENS.fonts.display}
              fontSize={compact ? "lg" : "xl"}
              color={EDITORIAL_TOKENS.colors.ink}
            >
              Schedule Reading
            </Heading>
            <SyncStatusPill state={scheduleHydration} onRetry={retrySync} />
          </HStack>
          <Text fontSize="xs" color={EDITORIAL_TOKENS.colors.inkMuted} mt={0.5}>
            Daily goal{" "}
            <Text
              as="span"
              fontWeight={600}
              color={EDITORIAL_TOKENS.colors.ink}
            >
              {schedule.dailyTarget}{" "}
              {schedule.goalType === "pages" ? "pages" : "mins"}
            </Text>{" "}
            · {streaks.currentWeekCompletedCount}/7 days
            {streaks.currentDayStreak > 0
              ? ` · ${streaks.currentDayStreak}d streak`
              : ""}
          </Text>
        </Box>

        <Popover
          placement="bottom-end"
          onOpen={() => {
            setDraftType(schedule.goalType);
            setDraftTarget(schedule.dailyTarget);
          }}
        >
          {({ onClose }) => (
            <>
              <PopoverTrigger>
                <Button
                  size="xs"
                  variant="editorialOutline"
                  leftIcon={<Icon as={FiSliders} boxSize={3} />}
                >
                  Goal
                </Button>
              </PopoverTrigger>
              <PopoverContent
                bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                borderColor={EDITORIAL_TOKENS.colors.border}
                boxShadow={EDITORIAL_TOKENS.shadows.card}
                w="240px"
              >
                <PopoverArrow bg={EDITORIAL_TOKENS.colors.surfaceElevated} />
                <PopoverBody p={4}>
                  <Text
                    fontSize="xs"
                    fontWeight={600}
                    color={EDITORIAL_TOKENS.colors.ink}
                    mb={2}
                  >
                    Daily Reading Target
                  </Text>

                  <HStack spacing={1.5} mb={3}>
                    <Button
                      size="xs"
                      flex={1}
                      variant={
                        draftType === "pages" ? "editorial" : "editorialOutline"
                      }
                      onClick={() => setDraftType("pages")}
                    >
                      Pages
                    </Button>
                    <Button
                      size="xs"
                      flex={1}
                      variant={
                        draftType === "minutes"
                          ? "editorial"
                          : "editorialOutline"
                      }
                      onClick={() => setDraftType("minutes")}
                    >
                      Minutes
                    </Button>
                  </HStack>

                  <NumberInput
                    size="sm"
                    min={5}
                    max={300}
                    value={draftTarget}
                    onChange={(_, val) =>
                      setDraftTarget(Number.isFinite(val) ? val : 20)
                    }
                    mb={3}
                  >
                    <NumberInputField
                      borderRadius="md"
                      borderColor={EDITORIAL_TOKENS.colors.border}
                    />
                    <NumberInputStepper>
                      <NumberIncrementStepper color={EDITORIAL_TOKENS.colors.inkMuted} />
                      <NumberDecrementStepper color={EDITORIAL_TOKENS.colors.inkMuted} />
                    </NumberInputStepper>
                  </NumberInput>

                  <Button
                    size="sm"
                    w="100%"
                    variant="editorial"
                    onClick={() => handleSaveGoal(onClose)}
                  >
                    Save Goal
                  </Button>
                </PopoverBody>
              </PopoverContent>
            </>
          )}
        </Popover>
      </Flex>

      {/* Sun - Sat Pill Strip */}
      <SimpleGrid columns={7} spacing={{ base: 1.5, md: 2 }}>
        {currentWeek.map((day) => {
          const isChecked = day.completed;
          return (
            <VStack
              key={day.dateKey}
              as="button"
              type="button"
              spacing={1.5}
              py={2.5}
              px={1}
              borderRadius="999px"
              bg={
                isChecked
                  ? EDITORIAL_TOKENS.colors.accent
                  : day.isToday
                  ? EDITORIAL_TOKENS.colors.surface
                  : "transparent"
              }
              border="1px solid"
              borderColor={
                isChecked
                  ? EDITORIAL_TOKENS.colors.accent
                  : day.isToday
                  ? EDITORIAL_TOKENS.colors.borderStrong
                  : "transparent"
              }
              color={
                isChecked
                  ? EDITORIAL_TOKENS.colors.accentInk
                  : day.isFuture
                  ? EDITORIAL_TOKENS.colors.inkSubtle
                  : EDITORIAL_TOKENS.colors.ink
              }
              cursor="pointer"
              transition="all 0.16s ease"
              _hover={{
                bg: isChecked
                  ? EDITORIAL_TOKENS.colors.accentHover
                  : EDITORIAL_TOKENS.colors.surface,
              }}
              onClick={() => toggleReadingDay(day.dateKey)}
              aria-label={`Mark ${day.dayLabel} ${
                isChecked ? "incomplete" : "complete"
              }`}
            >
              <Text
                fontSize="11px"
                fontWeight={600}
                color={
                  isChecked
                    ? EDITORIAL_TOKENS.colors.accentInk
                    : day.dayIndex === 0
                    ? EDITORIAL_TOKENS.colors.accent
                    : EDITORIAL_TOKENS.colors.inkMuted
                }
                opacity={isChecked ? 0.9 : 1}
              >
                {day.dayShort}
              </Text>
              <Flex
                w="28px"
                h="28px"
                borderRadius="full"
                align="center"
                justify="center"
                bg={
                  isChecked
                    ? "rgba(255,255,255,0.18)"
                    : day.isToday
                    ? EDITORIAL_TOKENS.colors.apricotSoft
                    : "transparent"
                }
                color={
                  isChecked
                    ? EDITORIAL_TOKENS.colors.accentInk
                    : day.isToday
                    ? EDITORIAL_TOKENS.colors.apricotInk
                    : "inherit"
                }
                fontSize="xs"
                fontWeight={700}
              >
                {isChecked ? (
                  <Icon as={FiCheck} boxSize={3.5} />
                ) : day.dayNumber > 0 ? (
                  day.dayNumber
                ) : (
                  "·"
                )}
              </Flex>
            </VStack>
          );
        })}
      </SimpleGrid>

      <Text
        fontSize="11px"
        color={EDITORIAL_TOKENS.colors.inkMuted}
        mt={3.5}
        textAlign="center"
      >
        {isAuthenticated
          ? "Tap any day to check off your reading session"
          : "Sign in to log reading sessions and sync your streak across devices"}
      </Text>
    </Box>
  );
}

export default ScheduleReadingWidget;
