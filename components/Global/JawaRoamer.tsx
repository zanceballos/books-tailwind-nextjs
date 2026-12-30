import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { Box, Button, Flex, Text } from "@chakra-ui/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { JawaMascot, type JawaMood } from "../mascots/JawaMascot";

const MotionDiv = motion.div;

const POKE_LINES = [
  "Uttini!",
  "Checking your shelves...",
  "Try asking me for a vibe!",
  "Spotted any good pages today?",
  "Psst — check your Wrapped!",
] as const;

const SLEEP_IDLE_MS = 20_000;
const ROAMER_SIZE = 54;
const BOTTOM_OFFSET_PX = 14;
const DESKTOP_MIN_WIDTH = 768;
const SIDEBAR_CLEARANCE_PX = 272;
const DOCK_CLEARANCE_PX = 200;

export interface JawaGuideEventDetail {
  selector?: string;
  route: string;
  label?: string;
  target?: string;
}

interface WaypointPath {
  x: number[];
  y: number[];
  scaleX: number[];
  scaleY: number[];
  rotate: number[];
  duration: number;
}

interface GuideState {
  route: string;
  label: string;
  targetEl: HTMLElement | null;
}

export interface JawaRoamerProps {
  roamEnabled: boolean;
  dockExpanded?: boolean;
  hidden?: boolean;
}

/**
 * Measures visible platform obstacles ONCE at path start (never inside rAF)
 * and builds a short 2–4 hop squash-and-stretch platformer keyframe path
 * onto intermediate headers/cards to reach the destination.
 */
function buildPlatformerPath(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  facing: 1 | -1
): WaypointPath {
  const baseBottomY = window.innerHeight - BOTTOM_OFFSET_PX - ROAMER_SIZE;
  const toOffsetY = (viewportY: number) =>
    Math.round(
      Math.max(
        -window.innerHeight + ROAMER_SIZE + 16,
        Math.min(0, viewportY - baseBottomY)
      )
    );

  // One-shot obstacle scan for platforms sitting between start and end
  const minX = Math.min(startX, endX) - 60;
  const maxX = Math.max(startX, endX) + 60;
  const candidates: Array<{ x: number; y: number }> = [];

  try {
    const nodes = document.querySelectorAll<HTMLElement>(
      "header, [data-jawa-platform], [data-jawa-target], main article"
    );
    nodes.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 60 || r.height < 28) return;
      const topY = toOffsetY(r.top - ROAMER_SIZE + 8);
      if (topY > -24 || topY < endY - 120) return;
      const midX = Math.round(
        Math.min(Math.max(16, r.left + r.width * 0.5), window.innerWidth - ROAMER_SIZE - 24)
      );
      if (midX >= minX && midX <= maxX) {
        candidates.push({ x: midX, y: topY });
      }
    });
  } catch {
    // Graceful straight hop fallback
  }

  // Pick up to 2 evenly spaced stepping stones climbing toward endY
  const sorted = candidates
    .filter((c) => Math.abs(c.y - startY) > 36 && Math.abs(c.y - endY) > 28)
    .sort((a, b) => b.y - a.y)
    .slice(0, 2);

  const waypoints: Array<{ x: number; y: number }> = [
    { x: startX, y: startY },
    ...sorted,
    { x: endX, y: endY },
  ];

  // Expand each leg with a lively arc peak & squash-and-stretch keyframes
  const x: number[] = [];
  const y: number[] = [];
  const scaleX: number[] = [];
  const scaleY: number[] = [];
  const rotate: number[] = [];

  for (let i = 0; i < waypoints.length; i += 1) {
    const cur = waypoints[i];
    if (i > 0) {
      const prev = waypoints[i - 1];
      const peakX = Math.round((prev.x + cur.x) / 2);
      const peakY = Math.min(prev.y, cur.y) - 52;
      // Take-off stretch
      x.push(prev.x);
      y.push(prev.y);
      scaleX.push(facing * 0.9);
      scaleY.push(1.14);
      rotate.push(facing * 7);
      // Mid-air hop arc
      x.push(peakX);
      y.push(peakY);
      scaleX.push(facing * 1.04);
      scaleY.push(0.96);
      rotate.push(facing * -5);
      // Landing squash
      x.push(cur.x);
      y.push(cur.y);
      scaleX.push(facing * 1.14);
      scaleY.push(0.86);
      rotate.push(facing * 3);
    } else {
      x.push(cur.x);
      y.push(cur.y);
      scaleX.push(facing);
      scaleY.push(1);
      rotate.push(0);
    }
  }
  // Settle cleanly
  x.push(endX);
  y.push(endY);
  scaleX.push(facing);
  scaleY.push(1);
  rotate.push(0);

  const hops = waypoints.length - 1;
  return { x, y, scaleX, scaleY, rotate, duration: Math.min(1.65, 0.55 + hops * 0.34) };
}

/**
 * Transparent, background-free roaming & platform-jumping mini-Jawa sprite.
 * Floats naturally over light (fig/plum) and dark (deep aubergine) surfaces
 * with a soft drop-shadow, one-shot obstacle hop pathing, poke reactions,
 * sleepy idle, and `"Skip →"` instant routing.
 */
export function JawaRoamer({
  roamEnabled,
  dockExpanded = false,
  hidden = false,
}: JawaRoamerProps) {
  const router = useRouter();
  const osReduced = useReducedMotion();
  const prefersReduced = Boolean(osReduced);

  const [mounted, setMounted] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [pageHidden, setPageHidden] = useState(false);

  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 320, y: 0 });
  const [facing, setFacing] = useState<1 | -1>(1);
  const [hopSeq, setHopSeq] = useState(0);
  const [mood, setMood] = useState<JawaMood>("idle");
  const [sleepy, setSleepy] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [guideState, setGuideState] = useState<GuideState | null>(null);
  const [activePath, setActivePath] = useState<WaypointPath | null>(null);

  const lastInteractionRef = useRef<number>(Date.now());
  const pokeIndexRef = useRef<number>(0);
  const roamTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const guideTimerRef = useRef<number | null>(null);
  const guideNavigatedRef = useRef<boolean>(false);
  const activeGuideRef = useRef<GuideState | null>(null);
  const posRef = useRef<{ x: number; y: number }>({ x: 320, y: 0 });

  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  useEffect(() => {
    setMounted(true);
    const updateViewport = () => {
      const desktop = window.innerWidth >= DESKTOP_MIN_WIDTH;
      setIsDesktop(desktop);
      const minX = window.innerWidth >= 1024 ? SIDEBAR_CLEARANCE_PX : 24;
      const maxX = Math.max(minX, window.innerWidth - DOCK_CLEARANCE_PX);
      setPos((prev) => ({
        x: Math.min(Math.max(prev.x, minX), maxX),
        y: 0,
      }));
    };
    updateViewport();
    window.addEventListener("resize", updateViewport, { passive: true });
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const onVisibility = () => {
      setPageHidden(document.hidden);
      if (!document.hidden) lastInteractionRef.current = Date.now();
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [mounted]);

  useEffect(() => {
    if (!mounted || typeof document === "undefined") return;
    const check = () => {
      setOverlayOpen(
        Boolean(
          document.querySelector(
            ".chakra-modal__content-container, .chakra-drawer__content-container"
          )
        )
      );
    };
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    const wake = () => {
      lastInteractionRef.current = Date.now();
      setSleepy(false);
    };
    window.addEventListener("pointerdown", wake, { passive: true });
    window.addEventListener("keydown", wake, { passive: true });
    window.addEventListener("scroll", wake, { passive: true });

    const sleepCheck = window.setInterval(() => {
      if (document.hidden || activeGuideRef.current) return;
      if (Date.now() - lastInteractionRef.current >= SLEEP_IDLE_MS) {
        setSleepy(true);
      }
    }, 2_500);

    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      window.removeEventListener("scroll", wake);
      window.clearInterval(sleepCheck);
    };
  }, [mounted]);

  const clearGuide = useCallback((pulseEl?: HTMLElement | null) => {
    if (guideTimerRef.current !== null) {
      window.clearTimeout(guideTimerRef.current);
      guideTimerRef.current = null;
    }
    if (pulseEl) pulseEl.classList.remove("jawa-target-pulse");
    activeGuideRef.current = null;
    setGuideState(null);
    setActivePath(null);
    setBubble(null);
    setMood("idle");
    setPos((prev) => ({ x: prev.x, y: 0 }));
  }, []);

  const finishGuide = useCallback(
    (route: string, targetEl?: HTMLElement | null) => {
      if (guideNavigatedRef.current) return;
      guideNavigatedRef.current = true;
      clearGuide(targetEl);
      if (route && router.asPath !== route) {
        void router.push(route);
      }
    },
    [clearGuide, router]
  );

  // Idle roaming along the bottom edge with occasional little hops
  useEffect(() => {
    const canRoam =
      mounted &&
      roamEnabled &&
      isDesktop &&
      !hidden &&
      !dockExpanded &&
      !overlayOpen &&
      !pageHidden &&
      !prefersReduced &&
      !guideState &&
      !sleepy;

    if (!canRoam) {
      if (roamTimerRef.current !== null) {
        window.clearTimeout(roamTimerRef.current);
        roamTimerRef.current = null;
      }
      return;
    }

    const scheduleStep = () => {
      const pauseMs = 3_800 + Math.floor(Math.random() * 4_200);
      roamTimerRef.current = window.setTimeout(() => {
        if (document.hidden || activeGuideRef.current) return;
        const minX = window.innerWidth >= 1024 ? SIDEBAR_CLEARANCE_PX : 24;
        const maxX = Math.max(minX + 60, window.innerWidth - DOCK_CLEARANCE_PX);
        const nextX = Math.round(minX + Math.random() * (maxX - minX));
        const nextFacing: 1 | -1 = nextX >= posRef.current.x ? 1 : -1;
        setFacing(nextFacing);
        setActivePath(null);
        setPos({ x: nextX, y: 0 });
        scheduleStep();
      }, pauseMs);
    };

    scheduleStep();
    return () => {
      if (roamTimerRef.current !== null) {
        window.clearTimeout(roamTimerRef.current);
        roamTimerRef.current = null;
      }
    };
  }, [
    mounted,
    roamEnabled,
    isDesktop,
    hidden,
    dockExpanded,
    overlayOpen,
    pageHidden,
    prefersReduced,
    guideState,
    sleepy,
  ]);

  // One-shot obstacle-jumping guided walk triggered via `jawa:guide`
  useEffect(() => {
    if (!mounted) return;

    const handleGuide = (event: Event) => {
      const custom = event as CustomEvent<JawaGuideEventDetail>;
      const detail = custom?.detail;
      if (!detail?.route) return;

      if (!roamEnabled || prefersReduced || !isDesktop || overlayOpen || hidden) {
        if (router.asPath !== detail.route) {
          void router.push(detail.route);
        }
        return;
      }

      const selector = detail.selector || `a[href="${detail.route}"]`;
      let targetEl: HTMLElement | null = null;
      try {
        targetEl = document.querySelector<HTMLElement>(selector);
      } catch {
        targetEl = null;
      }

      if (!targetEl) {
        if (router.asPath !== detail.route) {
          void router.push(detail.route);
        }
        return;
      }

      const rect = targetEl.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        if (router.asPath !== detail.route) {
          void router.push(detail.route);
        }
        return;
      }

      lastInteractionRef.current = Date.now();
      setSleepy(false);
      guideNavigatedRef.current = false;

      if (roamTimerRef.current !== null) window.clearTimeout(roamTimerRef.current);
      if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
      if (guideTimerRef.current !== null) window.clearTimeout(guideTimerRef.current);

      const baseBottomY = window.innerHeight - BOTTOM_OFFSET_PX - ROAMER_SIZE;
      const targetX = Math.round(
        Math.min(
          Math.max(16, rect.left + Math.min(rect.width, 160) * 0.5),
          window.innerWidth - ROAMER_SIZE - 24
        )
      );
      const targetY = Math.round(
        Math.max(
          -baseBottomY + 12,
          Math.min(0, rect.top + rect.height / 2 - ROAMER_SIZE / 2 - baseBottomY)
        )
      );

      const nextFacing: 1 | -1 = targetX >= posRef.current.x ? 1 : -1;
      const path = buildPlatformerPath(
        posRef.current.x,
        posRef.current.y,
        targetX,
        targetY,
        nextFacing
      );

      setFacing(nextFacing);
      setActivePath(path);
      setPos({ x: targetX, y: targetY });
      setMood("excited");
      setBubble("This way!");

      const nextGuide: GuideState = {
        route: detail.route,
        label: detail.label || "Destination",
        targetEl,
      };
      activeGuideRef.current = nextGuide;
      setGuideState(nextGuide);

      targetEl.classList.remove("jawa-target-pulse");
      void targetEl.offsetWidth;
      targetEl.classList.add("jawa-target-pulse");

      guideTimerRef.current = window.setTimeout(() => {
        finishGuide(detail.route, targetEl);
      }, Math.round(path.duration * 1000) + 280);
    };

    window.addEventListener("jawa:guide", handleGuide);
    return () => window.removeEventListener("jawa:guide", handleGuide);
  }, [mounted, roamEnabled, prefersReduced, isDesktop, overlayOpen, hidden, router, finishGuide]);

  useEffect(() => {
    if (!guideState) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") {
        e.preventDefault();
        finishGuide(guideState.route, guideState.targetEl);
      }
    };
    const onTargetClick = () => {
      finishGuide(guideState.route, guideState.targetEl);
    };
    window.addEventListener("keydown", onKey);
    guideState.targetEl?.addEventListener("click", onTargetClick, { once: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      guideState.targetEl?.removeEventListener("click", onTargetClick);
    };
  }, [guideState, finishGuide]);

  useEffect(() => {
    return () => {
      if (roamTimerRef.current !== null) window.clearTimeout(roamTimerRef.current);
      if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
      if (guideTimerRef.current !== null) window.clearTimeout(guideTimerRef.current);
    };
  }, []);

  const handlePoke = () => {
    lastInteractionRef.current = Date.now();
    setSleepy(false);
    setHopSeq((s) => s + 1);
    setMood("excited");
    const line = POKE_LINES[pokeIndexRef.current % POKE_LINES.length];
    pokeIndexRef.current += 1;
    setBubble(line);

    if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => {
      if (!activeGuideRef.current) {
        setBubble(null);
        setMood("idle");
      }
    }, 2_200);
  };

  const shouldRender =
    mounted &&
    isDesktop &&
    roamEnabled &&
    !hidden &&
    !overlayOpen &&
    !prefersReduced &&
    (!dockExpanded || Boolean(guideState));

  if (!shouldRender) return null;

  const bubbleAlignStyle: React.CSSProperties =
    pos.x < 160
      ? { left: 0 }
      : typeof window !== "undefined" && pos.x > window.innerWidth - 220
      ? { right: 0 }
      : { left: "50%", transform: "translateX(-50%)" };

  return (
    <Box
      position="fixed"
      inset={0}
      pointerEvents="none"
      zIndex={30}
      overflow="hidden"
      sx={{ "@media print": { display: "none" } }}
      aria-live="polite"
    >
      <MotionDiv
        style={{
          position: "fixed",
          left: 0,
          bottom: `${BOTTOM_OFFSET_PX}px`,
          pointerEvents: "none",
          willChange: "transform",
        }}
        initial={false}
        animate={
          activePath
            ? {
                x: activePath.x,
                y: activePath.y,
              }
            : {
                x: pos.x,
                y: pos.y,
              }
        }
        transition={
          activePath
            ? { duration: activePath.duration, ease: "easeInOut" }
            : { type: "spring", stiffness: 90, damping: 18, mass: 0.9 }
        }
      >
        {/* Keep speech bubble upright and un-flipped regardless of mascot facing */}
        <Box
          position="relative"
          display="inline-flex"
          flexDirection="column"
          alignItems="center"
        >
          <AnimatePresence>
            {bubble && (
              <MotionDiv
                key={bubble + (guideState ? "-guide" : "")}
                initial={{ opacity: 0, y: 6, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.94 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
                style={{
                  position: "absolute",
                  bottom: `${ROAMER_SIZE + 4}px`,
                  pointerEvents: guideState ? "auto" : "none",
                  whiteSpace: "nowrap",
                  maxWidth: "calc(100vw - 24px)",
                  ...bubbleAlignStyle,
                }}
              >
                <Flex
                  align="center"
                  gap={2}
                  px={2.5}
                  py={1}
                  borderRadius="full"
                  bg={EDITORIAL_TOKENS.colors.aubergine}
                  color="#F7F1F6"
                  border="1px solid"
                  borderColor={EDITORIAL_TOKENS.colors.aubergineBorder}
                  boxShadow="0 8px 20px -6px rgba(20, 12, 24, 0.45)"
                >
                  <Text fontSize="11px" fontWeight={600}>
                    {bubble}
                  </Text>
                  {guideState && (
                    <Button
                      type="button"
                      size="xs"
                      h="20px"
                      minW="auto"
                      px={2}
                      borderRadius="full"
                      bg="#E0A679"
                      color="#211A23"
                      fontSize="10px"
                      fontWeight={700}
                      _hover={{ bg: "#EAB68E" }}
                      _focusVisible={{
                        outline: "none",
                        boxShadow: "0 0 0 2px #FAF6F2",
                      }}
                      onClick={() =>
                        finishGuide(guideState.route, guideState.targetEl)
                      }
                    >
                      Skip →
                    </Button>
                  )}
                </Flex>
              </MotionDiv>
            )}
          </AnimatePresence>

          {sleepy && !bubble && !guideState && (
            <MotionDiv
              initial={{ opacity: 0, y: 2 }}
              animate={{ opacity: [0.35, 0.9, 0.35], y: [-2, -7, -2] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              style={{
                position: "absolute",
                top: "-8px",
                right: "-4px",
                fontSize: "10px",
                fontWeight: 700,
                color: "var(--editorial-accent)",
                pointerEvents: "none",
              }}
              aria-hidden="true"
            >
              zZz
            </MotionDiv>
          )}

          {/* Background-free, transparent mini-Jawa sprite with squash-and-stretch + soft drop-shadow */}
          <MotionDiv
            key={`hop-${hopSeq}`}
            initial={hopSeq > 0 ? { y: 0, scaleY: 1 } : false}
            animate={
              activePath
                ? {
                    scaleX: activePath.scaleX,
                    scaleY: activePath.scaleY,
                    rotate: activePath.rotate,
                    y: 0,
                    opacity: 1,
                  }
                : hopSeq > 0
                ? {
                    y: [0, -22, 0, -8, 0],
                    scaleX: facing,
                    scaleY: [1, 1.12, 0.88, 1.04, 1],
                    rotate: [0, -6, 4, 0],
                  }
                : sleepy
                ? { y: 0, scaleX: facing, scaleY: 1, rotate: -3, opacity: 0.88 }
                : { y: 0, scaleX: facing, scaleY: 1, rotate: 0, opacity: 1 }
            }
            transition={{
              duration: activePath ? activePath.duration : hopSeq > 0 ? 0.52 : 0.24,
              ease: "easeOut",
            }}
            style={{ pointerEvents: "auto" }}
          >
            <Box
              as="button"
              type="button"
              onClick={handlePoke}
              aria-label="Poke Jawa companion"
              bg="transparent"
              border="none"
              p={0}
              lineHeight={0}
              cursor="pointer"
              borderRadius="full"
              filter="drop-shadow(0 8px 12px rgba(26, 16, 30, 0.34))"
              _hover={{
                filter: "drop-shadow(0 10px 16px rgba(109, 59, 99, 0.45))",
              }}
              _focusVisible={{
                outline: "none",
                boxShadow: "0 0 0 3px var(--editorial-focus-ring)",
              }}
            >
              <JawaMascot
                mood={guideState ? "excited" : mood}
                size={ROAMER_SIZE}
                showBadge={false}
              />
            </Box>
          </MotionDiv>
        </Box>
      </MotionDiv>
    </Box>
  );
}

export default JawaRoamer;
