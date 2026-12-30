import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/router";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputRightElement,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Stack,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  FiArrowUp,
  FiBookmark,
  FiCheck,
  FiCompass,
  FiEyeOff,
  FiLayers,
  FiMoreHorizontal,
  FiPlus,
  FiRotateCcw,
  FiTrash2,
  FiX,
  FiZap,
} from "react-icons/fi";
import { auth } from "../../config/firebase";
import {
  stripDescriptionMarkdown,
  type Book,
  type BookSnapshot,
} from "../../lib/googleBooks";
import { JAWA_RATE_LIMIT_MESSAGE } from "../../lib/aiClient";
import { buildDeterministicMatchExplanation } from "../../lib/recommendations";
import {
  calculateBookProgress,
  useReaderStore,
  type ShelfType,
} from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { JawaMascot, type JawaMood } from "../mascots/JawaMascot";
import { JawaRoamer } from "./JawaRoamer";
import {
  SourceTransparencyPill,
  type TransparencySourceLabel,
} from "../ui/SourceTransparencyPill";
import { useEditorialToast } from "../ui/ToastProvider";

const MotionBox = motion(Box);
const MotionButton = motion(Box);

const SNOOZE_STORAGE_KEY = "jawashelf:companion-dock:hidden:v1";
const ROAM_STORAGE_KEY = "jawashelf:roam:enabled:v1";
const THREAD_STORAGE_KEY = "jawashelf:companion-dock:thread:v2";
const MAX_THREAD_MESSAGES = 6;
const MAX_PROMPT_CHARS = 280;
const CHAT_COOLDOWN_MS = 2_000;
const DIALOG_ID = "jawa-companion-dialog";
const HIDDEN_ROUTES = new Set(["/404", "/500", "/_error"]);

const ALLOWED_CLIENT_STATIC_ROUTES = new Set([
  "/",
  "/explore",
  "/trending",
  "/wrapped",
  "/schedule",
  "/favourites",
  "/bookshelves/all",
  "/account",
  "/About",
]);

function isSafeInternalHref(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return false;
  if (trimmed.includes("\\") || trimmed.includes("..") || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    return false;
  }
  if (/^(javascript|data|vbscript|http|https):/i.test(trimmed)) return false;
  if (ALLOWED_CLIENT_STATIC_ROUTES.has(trimmed)) return true;
  if (/^\/genres\/[a-z0-9-]{1,48}$/.test(trimmed)) return true;
  if (/^\/books\/details\/[A-Za-z0-9_-]{1,64}$/.test(trimmed)) return true;
  if (/^\/book\/[A-Za-z0-9_-]{1,64}$/.test(trimmed)) return true;
  if (/^\/explore\?mode=vibe&q=[A-Za-z0-9%._~+\-]{1,220}$/.test(trimmed)) return true;
  return false;
}

const PLAYFUL_FALLBACK_REPLY =
  "Uttini! Try asking to log pages, check your shelf vibe, or search a mood.";
const LOGOUT_GUIDANCE_REPLY =
  "I can\u2019t log you out, but you can sign out from your account settings.";
const LOGOUT_INTENT_REGEX = /\b(log\s*out|sign\s*out)\b/i;

function isGibberishInput(raw: string): boolean {
  const cleaned = raw.trim();
  if (!cleaned) return true;
  if (!/[a-z]/i.test(cleaned)) return true;
  if (/^(.)\1{2,}$/i.test(cleaned.replace(/\s+/g, ""))) return true;
  const tokens = cleaned
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z]/g, ""))
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const alphaOnly = tokens.join("");
  const vowelCount = (alphaOnly.match(/[aeiouy]/g) ?? []).length;
  const allowedShort = new Set([
    "hi", "hey", "yo", "sup", "ok", "help", "home",
    "book", "read", "tbr", "vibe", "wrap", "roast", "top", "new",
  ]);
  if (tokens.length === 1 && tokens[0].length <= 3 && !allowedShort.has(tokens[0])) {
    return true;
  }
  if (
    tokens.length === 1 &&
    tokens[0].length >= 5 &&
    (vowelCount === 0 || vowelCount / alphaOnly.length < 0.16 || /[bcdfghjklmnpqrstvwxz]{5,}/.test(tokens[0]))
  ) {
    return true;
  }
  if (alphaOnly.length >= 6 && vowelCount === 0) return true;
  return false;
}

function isEditableTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable) return true;
  return Boolean(el.closest("[contenteditable='true']"));
}

type RouteKind = "home" | "explore" | "detail" | "library" | "wrapped" | "other";
type DockStatus = "idle" | "searching" | "success" | "rate_limited" | "routing";

export type CompanionClientAction =
  | { type: "navigate"; href: string; label: string; target?: string }
  | { type: "search"; query: string; vibe?: boolean }
  | {
      type: "open_wrapped";
      period?: "week" | "month" | "year";
      tone?: "nice" | "roast";
    }
  | { type: "add_to_shelf"; shelf: ShelfType }
  | { type: "remove_from_shelf" }
  | { type: "set_status"; shelf: ShelfType }
  | { type: "log_pages"; deltaPages: number }
  | { type: "create_shelf"; name: string; description?: string }
  | { type: "remove" };

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: TransparencySourceLabel;
  badge?: string;
  rateLimited?: boolean;
  proposedAction?: CompanionClientAction | null;
  actionState?: "pending" | "confirmed" | "cancelled";
}

interface QuickActionChip {
  id: string;
  label: string;
  icon: React.ElementType;
  disabled?: boolean;
  onClick: () => void;
}

export interface JawaCompanionDockProps {
  /** Active book passed from pageProps on /books/details/[bookid] or /book/[id] */
  activeBook?: Book | null;
}

function makeMsgId(): string {
  return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function getRouteMeta(pathname: string): { kind: RouteKind; label: string } {
  if (pathname === "/") return { kind: "home", label: "Catch me up" };
  if (pathname === "/explore" || pathname === "/genres/[slug]") {
    return { kind: "explore", label: "Mood Search" };
  }
  if (pathname === "/books/details/[bookid]" || pathname === "/book/[id]") {
    return { kind: "detail", label: "Match?" };
  }
  if (pathname === "/wrapped") {
    return { kind: "wrapped", label: "Ask Jawa" };
  }
  if (
    pathname === "/favourites" ||
    pathname === "/bookshelves" ||
    pathname === "/bookshelves/all" ||
    pathname === "/bookshelves/shelve/[shelveid]"
  ) {
    return { kind: "library", label: "Shelf Vibe" };
  }
  return { kind: "other", label: "Ask Jawa" };
}

function computeShelfHash(ids: string[]): string {
  const sorted = Array.from(new Set(ids)).sort().join("|");
  if (!sorted) return "empty";
  let h = 2166136261;
  for (let i = 0; i < sorted.length; i += 1) {
    h ^= sorted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `s_${(h >>> 0).toString(16)}`;
}

function capWords(raw: string, maxWords = 56): string {
  const words = raw.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(" ");
  return `${words.slice(0, maxWords).join(" ").replace(/[,;:\s]+$/, "")}\u2026`;
}

function shelfLabel(shelf: ShelfType): string {
  if (shelf === "reading") return "Reading";
  if (shelf === "finished") return "Finished";
  return "Want to Read";
}

function isMutationAction(action: CompanionClientAction): boolean {
  return (
    action.type === "add_to_shelf" ||
    action.type === "remove_from_shelf" ||
    action.type === "set_status" ||
    action.type === "log_pages" ||
    action.type === "create_shelf" ||
    action.type === "remove"
  );
}

function describeAction(
  action: CompanionClientAction,
  targetTitle?: string | null
): string {
  const shortTitle = targetTitle
    ? `"${targetTitle.replace(/[:\-–—(].*$/, "").trim().slice(0, 26)}"`
    : "this book";
  switch (action.type) {
    case "navigate":
      return `Go to ${action.label}`;
    case "search":
      return `Search "${action.query}"`;
    case "open_wrapped":
      return `Open ${action.period ?? "week"} Wrapped`;
    case "add_to_shelf":
      return `Add ${shortTitle} to ${shelfLabel(action.shelf)}`;
    case "set_status":
      return `Move ${shortTitle} to ${shelfLabel(action.shelf)}`;
    case "log_pages":
      return `Log +${action.deltaPages} pages on ${shortTitle}`;
    case "create_shelf":
      return `Create shelf "${action.name}"`;
    case "remove":
    case "remove_from_shelf":
      return `Remove ${shortTitle} from shelf`;
  }
}

/**
 * Briefly pulses a ring around any element marked with `data-jawa-target="<name>"`
 * for ~1.8s so Jawa can draw attention to the destination after guided routing.
 */
export function pulseJawaTarget(targetName: string): void {
  if (typeof document === "undefined" || !targetName) return;
  const safeName = targetName.replace(/[^A-Za-z0-9_-]/g, "");
  if (!safeName) return;

  const el = document.querySelector<HTMLElement>(
    `[data-jawa-target="${safeName}"]`
  );
  if (!el) return;

  el.classList.remove("jawa-target-pulse");
  void el.offsetWidth;
  el.classList.add("jawa-target-pulse");

  window.setTimeout(() => {
    el.classList.remove("jawa-target-pulse");
  }, 1850);
}

const LOCAL_ROUTE_RULES: Array<{
  pattern: RegExp;
  action: CompanionClientAction;
}> = [
  {
    pattern: /\b(wrapped|weekly review|monthly review|year in books|receipt)\b/i,
    action: { type: "open_wrapped", period: "week", tone: "nice" },
  },
  {
    pattern: /\broast\s+(me|my reading|my shelf)\b/i,
    action: { type: "open_wrapped", period: "week", tone: "roast" },
  },
  {
    pattern: /\b(trending|popular|top books|top reads|charts|bestsellers?)\b/i,
    action: { type: "navigate", href: "/trending", label: "Trending" },
  },
  {
    pattern: /\b(explore|genres?|browse|discover|catalog)\b/i,
    action: {
      type: "navigate",
      href: "/explore",
      label: "Explore",
      target: "explore-search",
    },
  },
  {
    pattern: /\b(bookshelves|shelves|my library|my books)\b/i,
    action: {
      type: "navigate",
      href: "/bookshelves/all",
      label: "Bookshelves",
      target: "library",
    },
  },
  {
    pattern: /\b(favourites?|favorites?|saved)\b/i,
    action: {
      type: "navigate",
      href: "/favourites",
      label: "Favourites",
      target: "library",
    },
  },
  {
    pattern: /\b(schedule|streak|goals?|daily goal|pace)\b/i,
    action: { type: "navigate", href: "/schedule", label: "Reading Schedule" },
  },
  {
    pattern: /\b(account|vault|profile)\b/i,
    action: { type: "navigate", href: "/account", label: "Account" },
  },
  {
    pattern: /\b(about|credits?|info|who made)\b/i,
    action: { type: "navigate", href: "/About", label: "About" },
  },
  {
    pattern: /^(go\s+)?home$|^start$/i,
    action: { type: "navigate", href: "/", label: "Home" },
  },
  {
    pattern: /^fantasy$/i,
    action: { type: "navigate", href: "/genres/fantasy", label: "Fantasy" },
  },
  {
    pattern: /^(sci[- ]?fi|science fiction)$/i,
    action: { type: "navigate", href: "/genres/sci-fi", label: "Sci-Fi" },
  },
  {
    pattern: /^thrillers?$/i,
    action: { type: "navigate", href: "/genres/thriller", label: "Thriller" },
  },
  {
    pattern: /^myster(y|ies)$/i,
    action: { type: "navigate", href: "/genres/mystery", label: "Mystery" },
  },
  {
    pattern: /^romance$/i,
    action: { type: "navigate", href: "/genres/romance", label: "Romance" },
  },
  {
    pattern: /^non[- ]?fiction$/i,
    action: {
      type: "navigate",
      href: "/genres/non-fiction",
      label: "Non-Fiction",
    },
  },
  {
    pattern: /^classics?$/i,
    action: { type: "navigate", href: "/genres/classics", label: "Classics" },
  },
  {
    pattern: /^(self[- ]?growth|self[- ]?help)$/i,
    action: {
      type: "navigate",
      href: "/genres/self-growth",
      label: "Self-Growth",
    },
  },
  {
    pattern: /^history$/i,
    action: { type: "navigate", href: "/genres/history", label: "History" },
  },
];

/**
 * Parses zero-quota local navigation/wrapped intents AND free-text mutation proposals.
 * Mutation proposals NEVER auto-execute — they always render inline Confirm / Cancel chips.
 */
function parseLocalCommand(input: string): {
  action: CompanionClientAction | null;
  isVibeFallback?: boolean;
} {
  const cleaned = input.trim();
  if (!cleaned) return { action: null };

  // 1. Log pages: "log 25 pages", "+15 pp", "read 10 pages"
  const pagesMatch = cleaned.match(
    /(?:^|\b)(?:log|add|read|\+)\s*(\d{1,3})\s*(?:p|pp|pg|pgs|pages?)\b/i
  );
  if (pagesMatch) {
    const n = Number.parseInt(pagesMatch[1], 10);
    if (n >= 1 && n <= 500) {
      return { action: { type: "log_pages", deltaPages: n } };
    }
  }

  // 2. Create shelf: 'create shelf Cozy Reads' / 'new shelf "Night Owl"'
  const shelfMatch = cleaned.match(
    /(?:create|make|new)\s+(?:a\s+)?(?:custom\s+)?shelf\s+(?:called\s+|named\s+)?["']?([A-Za-z0-9\s\-&']{2,48})["']?/i
  );
  if (shelfMatch && shelfMatch[1]?.trim()) {
    return {
      action: { type: "create_shelf", name: shelfMatch[1].trim() },
    };
  }

  // 3. Remove from shelf
  if (/\b(remove|delete|unshelve)\b.*\b(book|shelf|this)\b/i.test(cleaned)) {
    return { action: { type: "remove" } };
  }

  // 4. Add/move shelf status
  if (/\b(mark|set|move|switch)\b.*\b(finished|done|completed)\b/i.test(cleaned)) {
    return { action: { type: "set_status", shelf: "finished" } };
  }
  if (/\b(add|save|put)\b.*\b(want to read|tbr|wishlist|later)\b/i.test(cleaned)) {
    return { action: { type: "add_to_shelf", shelf: "want-to-read" } };
  }
  if (/\b(start reading|mark.*reading|move.*reading|add.*reading)\b/i.test(cleaned)) {
    return { action: { type: "set_status", shelf: "reading" } };
  }

  // 5. Instant local navigation & Wrapped intents
  for (const rule of LOCAL_ROUTE_RULES) {
    if (rule.pattern.test(cleaned)) {
      return { action: rule.action };
    }
  }

  // 6. Explicit vibe search phrasing
  if (/\b(like|vibe|mood|recommend|suggest|similar to|rainy|cozy|dark)\b/i.test(cleaned)) {
    return { action: null, isVibeFallback: true };
  }

  return { action: null };
}

function loadInitialThread(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(THREAD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatMessage[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((m) => m && typeof m.text === "string" && (m.role === "user" || m.role === "assistant"))
      .slice(-MAX_THREAD_MESSAGES)
      .map((m) => ({
        ...m,
        // Never restore stale pending confirmation prompts across fresh loads
        actionState: m.actionState === "pending" ? "cancelled" : m.actionState,
      }));
  } catch {
    return [];
  }
}

/**
 * Persistent, context-aware, action-capable floating Jawa AI chat & command dock.
 * - Keeps session chat thread (max 6 messages) with one-tap clear/reset
 * - Runs zero-quota local route/chip actions immediately
 * - Guards free-text/AI write actions with inline Confirm / Cancel + Undo toasts
 * - Auto-collapses & yields z-index when full Chakra modals/drawers are open
 */
export function JawaCompanionDock({
  activeBook = null,
}: JawaCompanionDockProps) {
  const router = useRouter();
  const osReduced = useReducedMotion();
  const toast = useEditorialToast();
  const {
    isAuthenticated,
    addToShelf,
    moveToShelf,
    removeFromShelf,
    getShelfEntry,
    getShelfForBook,
    getBooksByShelf,
    getFavourites,
    updateProgress,
    createCustomShelf,
    deleteCustomShelf,
    customShelves,
    shelfCounts,
    schedule,
  } = useReaderStore();

  const [mounted, setMounted] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [roamEnabled, setRoamEnabled] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [status, setStatus] = useState<DockStatus>("idle");
  const [activeSource, setActiveSource] =
    useState<TransparencySourceLabel | null>(null);
  const [thread, setThread] = useState<ChatMessage[]>([]);
  const [command, setCommand] = useState("");
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [sendCooldownActive, setSendCooldownActive] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const pendingTargetRef = useRef<string | null>(null);
  const navTimerRef = useRef<number | null>(null);
  const sendCooldownTimerRef = useRef<number | null>(null);
  const wasExpandedRef = useRef(false);

  useEffect(() => {
    setMounted(true);
    try {
      if (window.sessionStorage.getItem(SNOOZE_STORAGE_KEY) === "true") {
        setHidden(true);
      }
      const savedRoam = window.localStorage.getItem(ROAM_STORAGE_KEY);
      if (savedRoam === "false") {
        setRoamEnabled(false);
      }
      setThread(loadInitialThread());
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Persist compact thread (max 6 messages) to sessionStorage
  useEffect(() => {
    if (!mounted) return;
    try {
      if (thread.length === 0) {
        window.sessionStorage.removeItem(THREAD_STORAGE_KEY);
      } else {
        window.sessionStorage.setItem(
          THREAD_STORAGE_KEY,
          JSON.stringify(thread.slice(-MAX_THREAD_MESSAGES))
        );
      }
    } catch {
      // Ignore storage access errors
    }
  }, [mounted, thread]);

  // Auto-scroll chat thread cleanly
  useEffect(() => {
    if (expanded) {
      threadEndRef.current?.scrollIntoView({
        behavior: osReduced ? "auto" : "smooth",
        block: "end",
      });
    }
  }, [expanded, thread.length, status, osReduced]);

  // Auto-collapse & yield z-index when full drawers/modals open
  useEffect(() => {
    if (!mounted || typeof document === "undefined") return;

    const checkOverlays = () => {
      const externalOverlay = document.querySelector(
        ".chakra-modal__content-container, .chakra-drawer__content-container"
      );
      const hasExternal = Boolean(externalOverlay);
      setOverlayOpen(hasExternal);
      if (hasExternal) {
        setExpanded(false);
      }
    };

    checkOverlays();
    const observer = new MutationObserver(checkOverlays);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [mounted]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    const onRouteDone = () => {
      const target = pendingTargetRef.current;
      if (target) {
        pendingTargetRef.current = null;
        window.setTimeout(() => pulseJawaTarget(target), 120);
      }
    };
    router.events.on("routeChangeComplete", onRouteDone);
    return () => {
      router.events.off("routeChangeComplete", onRouteDone);
    };
  }, [router.events]);

  useEffect(() => {
    abortRef.current?.abort();
    setStatus("idle");
    setActiveSource(null);
  }, [router.pathname, activeBook?.id]);

  // Focus management: focus input on open, return focus to collapsed pill on close
  useEffect(() => {
    if (expanded) {
      wasExpandedRef.current = true;
      const t = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(t);
    }
    if (wasExpandedRef.current) {
      wasExpandedRef.current = false;
      const t = window.setTimeout(() => {
        triggerRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(t);
    }
  }, [expanded]);

  // Keyboard-first controls: Escape closes dock, Cmd/Ctrl+J toggles (Cmd/Ctrl+K respects existing search bar)
  useEffect(() => {
    if (!mounted || hidden || HIDDEN_ROUTES.has(router.pathname)) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && expanded) {
        event.preventDefault();
        setExpanded(false);
        return;
      }

      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (!mod || (key !== "j" && key !== "k")) return;
      if (isEditableTarget(event.target)) return;
      if (key === "k" && event.defaultPrevented) return;
      if (overlayOpen) return;

      event.preventDefault();
      setExpanded((prev) => !prev);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mounted, hidden, router.pathname, expanded, overlayOpen]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
      if (sendCooldownTimerRef.current !== null) {
        window.clearTimeout(sendCooldownTimerRef.current);
      }
    };
  }, []);

  const routeMeta = useMemo(
    () => getRouteMeta(router.pathname),
    [router.pathname]
  );

  const readingEntries = getBooksByShelf("reading");
  const topReadingEntry = readingEntries[0] ?? null;
  const activeBookEntry = activeBook ? getShelfEntry(activeBook.id) : null;
  const activeBookShelf = activeBook ? getShelfForBook(activeBook.id) : null;

  // Book target for page/shelf actions: active detail book first, else top currently reading
  const targetBookMeta = useMemo<{
    id: string;
    book: Book | BookSnapshot;
    title: string;
    shelf: ShelfType | null;
    currentPage: number;
    totalPages: number | null;
  } | null>(() => {
    if (activeBook) {
      return {
        id: activeBook.id,
        book: activeBook,
        title: activeBook.title,
        shelf: activeBookShelf,
        currentPage: activeBookEntry?.progress.currentPage ?? 0,
        totalPages:
          activeBookEntry?.progress.totalPages ?? activeBook.pageCount ?? null,
      };
    }
    if (topReadingEntry) {
      return {
        id: topReadingEntry.book.id,
        book: topReadingEntry.book,
        title: topReadingEntry.book.title,
        shelf: topReadingEntry.shelf,
        currentPage: topReadingEntry.progress.currentPage,
        totalPages: topReadingEntry.progress.totalPages,
      };
    }
    return null;
  }, [activeBook, activeBookEntry, activeBookShelf, topReadingEntry]);

  const tasteBooks = useMemo(() => {
    const favs = getFavourites();
    const finished = getBooksByShelf("finished").map((e) => e.book);
    const seen = new Set<string>();
    const picked: Array<{
      id: string;
      title: string;
      authors: string[];
      categories: string[];
    }> = [];
    for (const snap of [...favs, ...finished]) {
      if (!snap?.id || snap.id === activeBook?.id || seen.has(snap.id)) continue;
      seen.add(snap.id);
      picked.push({
        id: snap.id,
        title: snap.title,
        authors: snap.authors.slice(0, 2),
        categories: snap.categories.slice(0, 2),
      });
      if (picked.length >= 3) break;
    }
    return picked;
  }, [activeBook?.id, getBooksByShelf, getFavourites]);

  const shelfBooks = useMemo(() => {
    const favs = getFavourites();
    const reading = getBooksByShelf("reading").map((e) => e.book);
    const finished = getBooksByShelf("finished").map((e) => e.book);
    const want = getBooksByShelf("want-to-read").map((e) => e.book);
    const seen = new Set<string>();
    const list: Array<{
      id: string;
      title: string;
      authors: string[];
      categories: string[];
    }> = [];
    for (const snap of [...favs, ...reading, ...finished, ...want]) {
      if (!snap?.id || seen.has(snap.id)) continue;
      seen.add(snap.id);
      list.push({
        id: snap.id,
        title: snap.title,
        authors: snap.authors.slice(0, 2),
        categories: snap.categories.slice(0, 2),
      });
      if (list.length >= 30) break;
    }
    return list;
  }, [getBooksByShelf, getFavourites]);

  const shelfHash = useMemo(
    () => computeShelfHash(shelfBooks.map((b) => b.id)),
    [shelfBooks]
  );

  const appendMessage = useCallback(
    (msg: Omit<ChatMessage, "id">): string => {
      const id = makeMsgId();
      setThread((prev) => [...prev, { ...msg, id }].slice(-MAX_THREAD_MESSAGES));
      return id;
    },
    []
  );

  const handleClearThread = useCallback(() => {
    abortRef.current?.abort();
    setThread([]);
    setStatus("idle");
    setActiveSource(null);
  }, []);

  const buildAuthHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    try {
      const user = auth?.currentUser;
      if (user && typeof user.getIdToken === "function") {
        const token = await user.getIdToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Proceed as guest
    }
    return headers;
  };

  const navigateWithPulse = useCallback(
    (href: string, label: string, target?: string) => {
      if (!isSafeInternalHref(href)) {
        appendMessage({
          role: "assistant",
          text: "I can only open internal JawaShelf pages.",
          source: "Live catalog",
        });
        return;
      }
      setStatus("routing");
      setActiveSource("Live catalog");
      setLiveAnnouncement(`Navigating to ${label}`);
      appendMessage({
        role: "assistant",
        text: `On it! Taking you to ${label}.`,
        source: "Live catalog",
      });
      pendingTargetRef.current = target ?? null;

      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }

      // Trigger interactive guided walk on desktop when Roam is On & motion allowed
      const canGuideWalk =
        typeof window !== "undefined" &&
        roamEnabled &&
        !osReduced &&
        !overlayOpen &&
        window.innerWidth >= 768 &&
        router.asPath !== href;

      if (canGuideWalk) {
        const selector = target
          ? `[data-jawa-target="${target}"]`
          : `a[href="${href}"]`;
        let hasVisibleTarget = false;
        try {
          const el = document.querySelector<HTMLElement>(selector);
          if (el) {
            const rect = el.getBoundingClientRect();
            hasVisibleTarget = rect.width > 0 || rect.height > 0;
          }
        } catch {
          hasVisibleTarget = false;
        }
        if (hasVisibleTarget) {
          setExpanded(false);
          setStatus("idle");
          window.dispatchEvent(
            new CustomEvent("jawa:guide", {
              detail: { selector, route: href, label, target },
            })
          );
          return;
        }
      }

      navTimerRef.current = window.setTimeout(
        () => {
          setExpanded(false);
          setStatus("idle");
          if (router.asPath === href && target) {
            pulseJawaTarget(target);
          } else {
            void router.push(href);
          }
        },
        osReduced ? 80 : 320
      );
    },
    [appendMessage, osReduced, overlayOpen, roamEnabled, router]
  );

  /**
   * Executes an allowlisted client action against `useReaderStore` or router,
   * attaching Undo feedback for every mutation.
   */
  const executeClientAction = useCallback(
    async (
      action: CompanionClientAction,
      options?: { silentMessage?: boolean }
    ): Promise<boolean> => {
      if (action.type === "navigate") {
        navigateWithPulse(action.href, action.label, action.target);
        return true;
      }

      if (action.type === "search") {
        const dest = action.vibe
          ? `/explore?mode=vibe&q=${encodeURIComponent(action.query)}`
          : `/search/books/${encodeURIComponent(action.query)}`;
        navigateWithPulse(dest, action.vibe ? "Mood Search" : `Search "${action.query}"`);
        return true;
      }

      if (action.type === "open_wrapped") {
        const params = new URLSearchParams();
        if (action.period && action.period !== "week") {
          params.set("period", action.period);
        }
        if (action.tone === "roast") {
          params.set("tone", "roast");
        }
        const qs = params.toString();
        navigateWithPulse(
          `/wrapped${qs ? `?${qs}` : ""}`,
          action.tone === "roast" ? "Wrapped Roast" : "Wrapped Review"
        );
        return true;
      }

      if (action.type === "create_shelf") {
        if (!isAuthenticated) {
          setLiveAnnouncement("Sign in required to create shelves.");
          appendMessage({
            role: "assistant",
            text: "Please sign in first to create custom shelves synced to your account.",
            source: "Your shelf",
            proposedAction: { type: "navigate", href: "/account/login", label: "Sign in" },
            actionState: "pending",
          });
          toast({
            title: "Sign in required",
            description: "Sign in to create custom bookshelves.",
            status: "info",
            icon: "jawa",
            action: { label: "Sign in", href: "/account/login" },
          });
          return false;
        }
        const createdId = await createCustomShelf(
          action.name,
          action.description || ""
        );
        if (!createdId) return false;
        setStatus("success");
        setActiveSource("Your shelf");
        setLiveAnnouncement(`Created shelf ${action.name}`);
        if (!options?.silentMessage) {
          appendMessage({
            role: "assistant",
            text: `Created shelf "${action.name}".`,
            source: "Your shelf",
          });
        }
        toast({
          title: `Created "${action.name}"`,
          status: "success",
          icon: "jawa",
          duration: 5000,
          action: {
            label: "Undo",
            onClick: () => {
              void deleteCustomShelf(createdId);
            },
          },
        });
        return true;
      }

      // Signed-out guardrail for all shelf/progress mutations
      if (!isAuthenticated) {
        setLiveAnnouncement("Sign in required to update your shelf.");
        appendMessage({
          role: "assistant",
          text: "Please sign in first so I can save changes to your cloud shelf.",
          source: "Your shelf",
          proposedAction: { type: "navigate", href: "/account/login", label: "Sign in" },
          actionState: "pending",
        });
        toast({
          title: "Sign in required",
          description: "Sign in to save books and reading progress.",
          status: "info",
          icon: "jawa",
          action: { label: "Sign in", href: "/account/login" },
        });
        return false;
      }

      // Remaining actions require a book target
      if (!targetBookMeta) {
        appendMessage({
          role: "assistant",
          text: "Open a book or start reading one first so I know which title to update.",
          source: "Your shelf",
        });
        return false;
      }

      const prevShelf = targetBookMeta.shelf;
      const prevPage = targetBookMeta.currentPage;
      const prevTotal = targetBookMeta.totalPages;
      const bookId = targetBookMeta.id;
      const bookObj = targetBookMeta.book;

      if (action.type === "add_to_shelf" || action.type === "set_status") {
        const ok =
          prevShelf && action.type === "set_status"
            ? moveToShelf(bookId, action.shelf)
            : addToShelf(bookObj, action.shelf);
        if (!ok) return false;

        setStatus("success");
        setActiveSource("Your shelf");
        if (!options?.silentMessage) {
          appendMessage({
            role: "assistant",
            text: `Moved "${targetBookMeta.title}" to ${shelfLabel(action.shelf)}.`,
            source: "Your shelf",
          });
        }
        toast({
          title: `Saved to ${shelfLabel(action.shelf)}`,
          description: targetBookMeta.title,
          status: "success",
          icon: "jawa",
          duration: 5000,
          action: {
            label: "Undo",
            onClick: () => {
              if (prevShelf) {
                moveToShelf(bookId, prevShelf);
              } else {
                removeFromShelf(bookId);
              }
            },
          },
        });
        return true;
      }

      if (action.type === "log_pages") {
        const nextPage = prevTotal
          ? Math.min(prevTotal, prevPage + action.deltaPages)
          : prevPage + action.deltaPages;
        const ok = updateProgress(bookId, nextPage, prevTotal, bookObj);
        if (!ok) return false;

        setStatus("success");
        setActiveSource("Your shelf");
        const note = prevTotal
          ? `Logged +${action.deltaPages} pp on "${targetBookMeta.title}" (now p. ${nextPage}/${prevTotal}).`
          : `Logged +${action.deltaPages} pp on "${targetBookMeta.title}" (now p. ${nextPage}).`;
        if (!options?.silentMessage) {
          appendMessage({
            role: "assistant",
            text: note,
            source: "Your shelf",
          });
        }
        toast({
          title: `+${action.deltaPages} pages logged`,
          description: `Now on p. ${nextPage}${prevTotal ? ` of ${prevTotal}` : ""}`,
          status: "success",
          icon: "jawa",
          duration: 5000,
          action: {
            label: "Undo",
            onClick: () => {
              updateProgress(bookId, prevPage, prevTotal, bookObj);
            },
          },
        });
        return true;
      }

      if (action.type === "remove" || action.type === "remove_from_shelf") {
        if (!prevShelf) {
          appendMessage({
            role: "assistant",
            text: `"${targetBookMeta.title}" isn't on a shelf yet.`,
            source: "Your shelf",
          });
          return false;
        }
        const ok = removeFromShelf(bookId);
        if (!ok) return false;
        setStatus("success");
        setActiveSource("Your shelf");
        toast({
          title: "Removed from shelf",
          description: targetBookMeta.title,
          status: "info",
          icon: "jawa",
          duration: 5000,
          action: {
            label: "Undo",
            onClick: () => {
              addToShelf(bookObj, prevShelf);
              if (prevPage > 0) {
                updateProgress(bookId, prevPage, prevTotal, bookObj);
              }
            },
          },
        });
        return true;
      }

      return false;
    },
    [
      addToShelf,
      appendMessage,
      createCustomShelf,
      deleteCustomShelf,
      isAuthenticated,
      moveToShelf,
      navigateWithPulse,
      removeFromShelf,
      targetBookMeta,
      toast,
      updateProgress,
    ]
  );

  const handleConfirmPendingAction = async (msgId: string, action: CompanionClientAction) => {
    setThread((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, actionState: "confirmed" } : m))
    );
    await executeClientAction(action, { silentMessage: false });
  };

  const handleCancelPendingAction = (msgId: string) => {
    setThread((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, actionState: "cancelled" } : m))
    );
    appendMessage({
      role: "assistant",
      text: "Cancelled — nothing on your shelf was changed.",
      source: "Your shelf",
    });
  };

  const runCompanionCall = async (
    payload: Record<string, unknown>,
    localFallbackText: string,
    fallbackSource: TransparencySourceLabel
  ) => {
    if (status === "searching" || cooldownSeconds > 0) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("searching");
    setActiveSource(fallbackSource);

    try {
      const headers = await buildAuthHeaders();
      const res = await fetch("/api/ai/companion", {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        text?: string;
        badge?: string;
        cached?: boolean;
        fallback?: boolean;
        message?: string;
        retryAfterSec?: number;
        retryAfter?: number;
        proposedAction?: CompanionClientAction | null;
      };

      if (controller.signal.aborted) return;

      if (res.status === 429) {
        const rawRetry = data.retryAfterSec ?? data.retryAfter;
        const retryAfter =
          typeof rawRetry === "number" && Number.isFinite(rawRetry)
            ? Math.min(300, Math.max(5, Math.round(rawRetry)))
            : 60;
        setCooldownSeconds(retryAfter);
        setStatus("rate_limited");
        setActiveSource(fallbackSource);
        setLiveAnnouncement(`Uttini! Rate limit reached. Wait ${retryAfter} seconds.`);
        appendMessage({
          role: "assistant",
          text: capWords(data.message || data.text?.trim() || localFallbackText, 50),
          source: fallbackSource,
          badge: `Uttini! · ${retryAfter}s`,
          rateLimited: true,
        });
        toast({
          title: "Uttini!",
          description: data.message || JAWA_RATE_LIMIT_MESSAGE,
          status: "warning",
          icon: "jawa",
          duration: 3200,
        });
        return;
      }

      if (!res.ok || data.fallback) {
        setStatus("rate_limited");
        setActiveSource(fallbackSource);
        appendMessage({
          role: "assistant",
          text: capWords(data.text?.trim() || localFallbackText, 50),
          source: fallbackSource,
          rateLimited: true,
        });
        return;
      }

      const source: TransparencySourceLabel = data.cached
        ? "AI summary · Cached"
        : "AI summary";
      const proposed = data.proposedAction ?? null;

      const replyText = capWords(data.text?.trim() || localFallbackText, 50);
      setStatus("success");
      setActiveSource(source);
      setLiveAnnouncement(replyText);
      appendMessage({
        role: "assistant",
        text: replyText,
        source,
        badge: data.badge,
        proposedAction: proposed,
        actionState: proposed ? "pending" : undefined,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      if (!controller.signal.aborted) {
        setStatus("rate_limited");
        setActiveSource(fallbackSource);
        appendMessage({
          role: "assistant",
          text: capWords(localFallbackText, 48),
          source: fallbackSource,
          rateLimited: true,
        });
      }
    }
  };

  const triggerRecap = () => {
    if (!topReadingEntry) return;
    if (!isAuthenticated) {
      navigateWithPulse("/account/login", "Sign in");
      return;
    }
    const calc = calculateBookProgress(
      topReadingEntry.progress.currentPage,
      topReadingEntry.progress.totalPages,
      schedule.dailyTarget
    );
    const book = topReadingEntry.book;
    appendMessage({ role: "user", text: `Catch me up on "${book.title}"` });
    void runCompanionCall(
      {
        mode: "recap",
        volumeId: book.id,
        title: book.title,
        authors: book.authors.slice(0, 2),
        categories: book.categories.slice(0, 3),
        description: "",
        pagesRead: calc.currentPage,
        totalPages: calc.totalPages ?? undefined,
        progressPercent: calc.percentage,
      },
      `You're on page ${calc.currentPage}${
        calc.totalPages ? ` of ${calc.totalPages}` : ""
      } in "${book.title}". Check your last bookmark for a spoiler-free reentry.`,
      "Your shelf"
    );
  };

  const triggerMatch = () => {
    if (!activeBook) return;
    if (!isAuthenticated) {
      navigateWithPulse("/account/login", "Sign in");
      return;
    }
    const det = buildDeterministicMatchExplanation(
      {
        title: activeBook.title,
        authors: activeBook.authors,
        categories: activeBook.categories,
      },
      tasteBooks
    );
    appendMessage({ role: "user", text: `Match "${activeBook.title}"?` });
    void runCompanionCall(
      {
        mode: "match",
        volumeId: activeBook.id,
        title: activeBook.title,
        authors: activeBook.authors.slice(0, 2),
        categories: activeBook.categories.slice(0, 3),
        description: stripDescriptionMarkdown(
          activeBook.description || activeBook.subtitle || ""
        ).slice(0, 400),
        tasteBooks,
      },
      det.text,
      tasteBooks.length > 0 ? "Your shelf" : "Live catalog"
    );
  };

  const triggerVibeCheck = () => {
    if (shelfBooks.length === 0) return;
    if (!isAuthenticated) {
      navigateWithPulse("/account/login", "Sign in");
      return;
    }
    appendMessage({ role: "user", text: "Check my shelf vibe" });
    void runCompanionCall(
      {
        mode: "vibe",
        title: "My Shelf",
        shelfHash,
        shelfBooks,
      },
      `Your ${shelfBooks.length}-book shelf mixes distinct voices. Try a shorter contrasting genre next for balance.`,
      "Your shelf"
    );
  };

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = command.trim().slice(0, MAX_PROMPT_CHARS);
    if (!cleaned || status === "searching" || sendCooldownActive) return;
    setCommand("");

    // Cancel any previous in-flight request cleanly
    abortRef.current?.abort();

    const parsed = parseLocalCommand(cleaned);
    appendMessage({ role: "user", text: cleaned });

    // Explicit logout guidance ONLY when user explicitly says log out / sign out
    if (LOGOUT_INTENT_REGEX.test(cleaned)) {
      setStatus("idle");
      setActiveSource("Your shelf");
      setLiveAnnouncement(LOGOUT_GUIDANCE_REPLY);
      appendMessage({
        role: "assistant",
        text: LOGOUT_GUIDANCE_REPLY,
        source: "Your shelf",
      });
      return;
    }

    // Playful zero-quota response for unrecognized gibberish/noise
    if (!parsed.action && !parsed.isVibeFallback && isGibberishInput(cleaned)) {
      setStatus("rate_limited");
      setActiveSource("Live catalog");
      setLiveAnnouncement(PLAYFUL_FALLBACK_REPLY);
      appendMessage({
        role: "assistant",
        text: PLAYFUL_FALLBACK_REPLY,
        source: "Live catalog",
        badge: "Uttini!",
        rateLimited: true,
      });
      return;
    }

    // Local navigation / Wrapped -> zero-quota instant execution
    if (parsed.action && !isMutationAction(parsed.action)) {
      void executeClientAction(parsed.action);
      return;
    }

    // Free-text write/mutation proposal -> ALWAYS require inline Confirm / Cancel
    if (parsed.action && isMutationAction(parsed.action)) {
      setStatus("idle");
      setActiveSource("Your shelf");
      const desc = describeAction(parsed.action, targetBookMeta?.title);
      setLiveAnnouncement(`Confirmation needed: ${desc}`);
      appendMessage({
        role: "assistant",
        text: `Ready to ${desc}. Confirm below?`,
        source: "Your shelf",
        proposedAction: parsed.action,
        actionState: "pending",
      });
      return;
    }

    // Vibe / mood query -> route directly to Jawa mood search
    if (parsed.isVibeFallback) {
      navigateWithPulse(
        `/explore?mode=vibe&q=${encodeURIComponent(cleaned.slice(0, 200))}`,
        "Mood Search"
      );
      return;
    }

    // Start 2s client-side cooldown on free-text LLM turns to protect quota
    setSendCooldownActive(true);
    if (sendCooldownTimerRef.current !== null) {
      window.clearTimeout(sendCooldownTimerRef.current);
    }
    sendCooldownTimerRef.current = window.setTimeout(() => {
      setSendCooldownActive(false);
    }, CHAT_COOLDOWN_MS);

    // General conversational prompt -> server mode: "chat" with live appContext snapshot
    const shelvesSnapshot = [
      { name: "Currently Reading", count: shelfCounts.reading },
      { name: "Want to Read", count: shelfCounts["want-to-read"] },
      { name: "Finished", count: shelfCounts.finished },
      ...customShelves.slice(0, 5).map((cs) => ({
        name: cs.name,
        count: cs.bookCount ?? 0,
      })),
    ];
    const readingSnapshot = readingEntries.slice(0, 4).map((e) => ({
      title: e.book.title,
      currentPage: e.progress.currentPage,
      totalPages: e.progress.totalPages,
    }));

    void runCompanionCall(
      {
        mode: "chat",
        prompt: cleaned,
        route: router.pathname,
        appContext: {
          pathname: router.pathname,
          isSignedIn: isAuthenticated,
          book: targetBookMeta
            ? {
                id: targetBookMeta.id,
                title: targetBookMeta.title,
                shelf: targetBookMeta.shelf,
                currentPage: targetBookMeta.currentPage,
                totalPages: targetBookMeta.totalPages,
              }
            : null,
          shelves: shelvesSnapshot,
          currentlyReading: readingSnapshot,
        },
        recentMessages: thread.slice(-4).map((m) => ({
          role: m.role,
          text: m.text,
        })),
      },
      PLAYFUL_FALLBACK_REPLY,
      "Live catalog"
    );
  };

  // Guard hydration, router readiness, snooze state, and error routes
  if (
    !mounted ||
    !router.isReady ||
    hidden ||
    HIDDEN_ROUTES.has(router.pathname)
  ) {
    return null;
  }

  const prefersReduced = Boolean(osReduced);

  const defaultSourcePill: TransparencySourceLabel =
    routeMeta.kind === "explore"
      ? "Live catalog"
      : routeMeta.kind === "detail"
      ? tasteBooks.length > 0
        ? "Your shelf"
        : "Live catalog"
      : routeMeta.kind === "home" || routeMeta.kind === "library" || routeMeta.kind === "wrapped"
      ? isAuthenticated || shelfBooks.length > 0
        ? "Your shelf"
        : "Live catalog"
      : "Live catalog";

  const pillSource: TransparencySourceLabel = activeSource ?? defaultSourcePill;

  const mascotMood: JawaMood =
    status === "searching"
      ? "searching"
      : status === "rate_limited"
      ? "rate_limited"
      : status === "routing"
      ? "excited"
      : status === "success"
      ? "success"
      : "idle";

  // Context-aware quick-action chips (personalized & mutating chips locked when signed out)
  const quickChips: QuickActionChip[] = [];
  if (!isAuthenticated) {
    quickChips.push({
      id: "vibe-search",
      label: "Vibe Search",
      icon: FiCompass,
      onClick: () => navigateWithPulse("/explore?mode=vibe", "Mood Search"),
    });
    quickChips.push({
      id: "explore",
      label: "Explore",
      icon: FiCompass,
      onClick: () => navigateWithPulse("/explore", "Explore"),
    });
    quickChips.push({
      id: "trending",
      label: "Trending",
      icon: FiZap,
      onClick: () => navigateWithPulse("/trending", "Trending"),
    });
  } else if (routeMeta.kind === "detail" && activeBook) {
    if (!activeBookShelf) {
      quickChips.push({
        id: "add-tbr",
        label: "+ Want to Read",
        icon: FiBookmark,
        onClick: () => void executeClientAction({ type: "add_to_shelf", shelf: "want-to-read" }),
      });
      quickChips.push({
        id: "start-reading",
        label: "Start Reading",
        icon: FiPlus,
        onClick: () => void executeClientAction({ type: "add_to_shelf", shelf: "reading" }),
      });
    } else if (activeBookShelf === "reading") {
      quickChips.push({
        id: "log-10",
        label: "+10 pp",
        icon: FiPlus,
        onClick: () => void executeClientAction({ type: "log_pages", deltaPages: 10 }),
      });
      quickChips.push({
        id: "log-25",
        label: "+25 pp",
        icon: FiPlus,
        onClick: () => void executeClientAction({ type: "log_pages", deltaPages: 25 }),
      });
      quickChips.push({
        id: "mark-finished",
        label: "Finished",
        icon: FiCheck,
        onClick: () => void executeClientAction({ type: "set_status", shelf: "finished" }),
      });
    } else if (activeBookShelf === "want-to-read") {
      quickChips.push({
        id: "switch-reading",
        label: "Start Reading",
        icon: FiPlus,
        onClick: () => void executeClientAction({ type: "set_status", shelf: "reading" }),
      });
    }
    quickChips.push({
      id: "match",
      label: cooldownSeconds > 0 ? `Wait ${cooldownSeconds}s` : "Match?",
      icon: FiZap,
      disabled: status === "searching" || cooldownSeconds > 0,
      onClick: triggerMatch,
    });
  } else if (routeMeta.kind === "home") {
    if (isAuthenticated && topReadingEntry) {
      quickChips.push({
        id: "recap",
        label: cooldownSeconds > 0 ? `Wait ${cooldownSeconds}s` : "Catch me up",
        icon: FiZap,
        disabled: status === "searching" || cooldownSeconds > 0,
        onClick: triggerRecap,
      });
      quickChips.push({
        id: "home-log-10",
        label: "+10 pp",
        icon: FiPlus,
        onClick: () => void executeClientAction({ type: "log_pages", deltaPages: 10 }),
      });
      quickChips.push({
        id: "home-log-25",
        label: "+25 pp",
        icon: FiPlus,
        onClick: () => void executeClientAction({ type: "log_pages", deltaPages: 25 }),
      });
    }
    quickChips.push({
      id: "wrapped",
      label: "Wrapped",
      icon: FiLayers,
      onClick: () => navigateWithPulse("/wrapped", "Wrapped Review"),
    });
    if (!topReadingEntry) {
      quickChips.push({
        id: "vibe-search",
        label: "Vibe Search",
        icon: FiCompass,
        onClick: () => navigateWithPulse("/explore?mode=vibe", "Mood Search"),
      });
    }
  } else if (routeMeta.kind === "library") {
    quickChips.push({
      id: "shelf-vibe",
      label: cooldownSeconds > 0 ? `Wait ${cooldownSeconds}s` : "Shelf Vibe",
      icon: FiZap,
      disabled: shelfBooks.length === 0 || status === "searching" || cooldownSeconds > 0,
      onClick: triggerVibeCheck,
    });
    quickChips.push({
      id: "wrapped",
      label: "Wrapped",
      icon: FiLayers,
      onClick: () => navigateWithPulse("/wrapped", "Wrapped Review"),
    });
  } else {
    quickChips.push({
      id: "vibe-search",
      label: "Vibe Search",
      icon: FiCompass,
      onClick: () => navigateWithPulse("/explore?mode=vibe", "Mood Search"),
    });
    quickChips.push({
      id: "wrapped",
      label: "Wrapped",
      icon: FiLayers,
      onClick: () => navigateWithPulse("/wrapped", "Wrapped Review"),
    });
  }

  const handleToggleRoam = () => {
    setRoamEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(ROAM_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleSnooze = () => {
    abortRef.current?.abort();
    setExpanded(false);
    setHidden(true);
    try {
      window.sessionStorage.setItem(SNOOZE_STORAGE_KEY, "true");
    } catch {
      // Ignore storage errors
    }
  };

  const transition = prefersReduced
    ? { duration: 0.1 }
    : { type: "spring" as const, stiffness: 380, damping: 32 };

  return (
    <Box
      data-jawa-dock="true"
      position="fixed"
      right={{ base: "1rem", sm: "1.5rem" }}
      bottom={{
        base: "max(1rem, env(safe-area-inset-bottom, 0px))",
        sm: "1.5rem",
      }}
      zIndex={overlayOpen ? 10 : 40}
      opacity={overlayOpen ? 0.5 : 1}
      pointerEvents={overlayOpen ? "none" : "auto"}
      transition={prefersReduced ? "none" : "opacity 0.18s ease"}
      sx={{ "@media print": { display: "none" } }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {!expanded ? (
          <MotionButton
            key="jawa-dock-pill"
            ref={triggerRef}
            as="button"
            type="button"
            onClick={() => setExpanded(true)}
            aria-label={`Open Jawa Companion: ${routeMeta.label}`}
            aria-expanded={expanded}
            aria-controls={DIALOG_ID}
            display="inline-flex"
            alignItems="center"
            gap={2}
            minH="44px"
            pl={1.5}
            pr={3.5}
            py={1.5}
            borderRadius="full"
            bg={EDITORIAL_TOKENS.colors.surfaceElevated}
            color={EDITORIAL_TOKENS.colors.ink}
            border="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.borderStrong}
            boxShadow={EDITORIAL_TOKENS.shadows.card}
            cursor="pointer"
            _hover={{
              borderColor: EDITORIAL_TOKENS.colors.accent,
              bg: EDITORIAL_TOKENS.colors.surface,
            }}
            _focusVisible={{
              outline: "none",
              boxShadow: "0 0 0 3px var(--editorial-focus-ring)",
            }}
            initial={prefersReduced ? false : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: 6, scale: 0.96 }}
            transition={prefersReduced ? { duration: 0 } : transition}
          >
            <Flex
              w="32px"
              h="32px"
              borderRadius="full"
              bg={EDITORIAL_TOKENS.colors.aubergine}
              border="1px solid"
              borderColor={EDITORIAL_TOKENS.colors.aubergineBorder}
              align="center"
              justify="center"
              overflow="hidden"
              flexShrink={0}
            >
              <JawaMascot
                mood={mascotMood}
                size={28}
                showBadge={false}
                ariaLabel="Jawa companion"
              />
            </Flex>
            <Text fontSize="xs" fontWeight={600} whiteSpace="nowrap">
              {routeMeta.label}
            </Text>
          </MotionButton>
        ) : (
          <MotionBox
            key="jawa-dock-card"
            id={DIALOG_ID}
            display="flex"
            flexDirection="column"
            w={{ base: "calc(100vw - 2rem)", sm: "348px" }}
            maxW="calc(100vw - 2rem)"
            maxH={{ base: "75dvh", sm: "560px" }}
            overflowX="hidden"
            overflowY="hidden"
            borderRadius="20px"
            bg="rgba(255, 255, 255, 0.96)"
            backdropFilter="blur(14px)"
            color={EDITORIAL_TOKENS.colors.ink}
            border="1px solid"
            borderColor={
              status === "rate_limited"
                ? EDITORIAL_TOKENS.colors.apricotBorder
                : EDITORIAL_TOKENS.colors.border
            }
            boxShadow="0 24px 48px -12px rgba(33, 26, 35, 0.22), 0 8px 20px -6px rgba(109, 59, 99, 0.14)"
            sx={{
              ".dark &": {
                bg: "rgba(27, 21, 32, 0.94)",
                boxShadow:
                  "0 24px 48px -12px rgba(0, 0, 0, 0.68), 0 8px 20px -6px rgba(185, 122, 173, 0.16)",
              },
            }}
            overflow="hidden"
            role="dialog"
            aria-modal="false"
            aria-label="Jawa Companion"
            initial={prefersReduced ? false : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? undefined : { opacity: 0, y: 10, scale: 0.96 }}
            transition={prefersReduced ? { duration: 0 } : transition}
          >
            {/* Header */}
            <Flex
              align="center"
              justify="space-between"
              gap={2}
              px={4}
              pt={3.5}
              pb={2}
            >
              <HStack spacing={2.5} minW={0}>
                <Flex
                  w="36px"
                  h="36px"
                  borderRadius="12px"
                  bg={EDITORIAL_TOKENS.colors.aubergine}
                  border="1px solid"
                  borderColor={EDITORIAL_TOKENS.colors.aubergineBorder}
                  align="center"
                  justify="center"
                  overflow="hidden"
                  flexShrink={0}
                >
                  <JawaMascot
                    mood={mascotMood}
                    size={30}
                    showBadge={false}
                    ariaLabel={`Jawa companion (${mascotMood})`}
                  />
                </Flex>
                <Box minW={0}>
                  <Text
                    fontFamily={EDITORIAL_TOKENS.fonts.display}
                    fontSize="14px"
                    fontWeight={600}
                    color={
                      status === "rate_limited"
                        ? EDITORIAL_TOKENS.colors.apricotInk
                        : EDITORIAL_TOKENS.colors.ink
                    }
                    lineHeight="1.15"
                    noOfLines={1}
                  >
                    {status === "rate_limited" ? "Uttini!" : "Jawa Companion"}
                  </Text>
                  <HStack spacing={1.5} mt={0.5} flexWrap="wrap">
                    <SourceTransparencyPill source={pillSource} />
                    {cooldownSeconds > 0 && (
                      <Badge
                        variant="editorialOchre"
                        fontSize="9px"
                        borderRadius="full"
                        px={1.5}
                        py={0}
                      >
                        Retry in {cooldownSeconds}s
                      </Badge>
                    )}
                  </HStack>
                </Box>
              </HStack>

              <HStack spacing={0.5} flexShrink={0}>
                {thread.length > 0 && (
                  <Button
                    aria-label="Clear chat"
                    size="xs"
                    minH={{ base: "40px", md: "28px" }}
                    px={2}
                    variant="ghost"
                    leftIcon={<Icon as={FiRotateCcw} boxSize={3} />}
                    color={EDITORIAL_TOKENS.colors.inkMuted}
                    _hover={{
                      bg: EDITORIAL_TOKENS.colors.surfaceHover,
                      color: EDITORIAL_TOKENS.colors.ink,
                    }}
                    onClick={handleClearThread}
                  >
                    Clear
                  </Button>
                )}

                <Menu placement="top-end" autoSelect={false}>
                  <MenuButton
                    as={IconButton}
                    aria-label="Companion options"
                    icon={<Icon as={FiMoreHorizontal} boxSize={3.5} />}
                    size="xs"
                    minW={{ base: "40px", md: "28px" }}
                    minH={{ base: "40px", md: "28px" }}
                    variant="ghost"
                    isRound
                    color={EDITORIAL_TOKENS.colors.inkSubtle}
                    _hover={{
                      bg: EDITORIAL_TOKENS.colors.surfaceHover,
                      color: EDITORIAL_TOKENS.colors.ink,
                    }}
                  />
                  <MenuList
                    minW="168px"
                    py={1}
                    bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                    borderColor={EDITORIAL_TOKENS.colors.border}
                    boxShadow={EDITORIAL_TOKENS.shadows.card}
                  >
                    <MenuItem
                      icon={<Icon as={FiCompass} boxSize={3.5} />}
                      fontSize="xs"
                      onClick={handleToggleRoam}
                    >
                      Roam: {roamEnabled ? "On" : "Parked"}
                    </MenuItem>
                    {thread.length > 0 && (
                      <MenuItem
                        icon={<Icon as={FiTrash2} boxSize={3.5} />}
                        fontSize="xs"
                        onClick={handleClearThread}
                      >
                        Reset chat thread
                      </MenuItem>
                    )}
                    <MenuItem
                      icon={<Icon as={FiEyeOff} boxSize={3.5} />}
                      fontSize="xs"
                      color={EDITORIAL_TOKENS.colors.inkMuted}
                      onClick={handleSnooze}
                    >
                      Snooze for session
                    </MenuItem>
                  </MenuList>
                </Menu>

                <IconButton
                  aria-label="Close Jawa companion"
                  icon={<Icon as={FiX} boxSize={3.5} />}
                  size="xs"
                  minW={{ base: "40px", md: "28px" }}
                  minH={{ base: "40px", md: "28px" }}
                  variant="ghost"
                  isRound
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  _hover={{
                    bg: EDITORIAL_TOKENS.colors.surfaceHover,
                    color: EDITORIAL_TOKENS.colors.ink,
                  }}
                  onClick={() => setExpanded(false)}
                />
              </HStack>
            </Flex>

            {/* Body (flex-shrinkable so input bar stays pinned when mobile keyboard opens) */}
            <Stack
              spacing={2.5}
              px={{ base: 3, sm: 4 }}
              pt={1}
              pb={3.5}
              flex={1}
              minH={0}
              overflow="hidden"
            >
              {/* Visually hidden polite announcer for screen readers */}
              <Box
                role="status"
                aria-live="polite"
                aria-atomic="true"
                position="absolute"
                w="1px"
                h="1px"
                p={0}
                m="-1px"
                overflow="hidden"
                sx={{ clip: "rect(0, 0, 0, 0)", clipPath: "inset(50%)" }}
                whiteSpace="nowrap"
              >
                {status === "searching"
                  ? "Jawa is checking the Sandcrawler archives."
                  : status === "rate_limited"
                  ? "Uttini! Rate limit reached. Try again shortly."
                  : liveAnnouncement}
              </Box>

              {/* Compact Chat Thread (max 6 messages, hidden scrollbar clutter) */}
              <Box
                role="log"
                aria-live="polite"
                aria-relevant="additions text"
                flex={1}
                minH="60px"
                maxH={{ base: "34dvh", sm: "210px" }}
                overflowY="auto"
                className="scrollbar-hide"
                pr={0.5}
              >
                {thread.length === 0 && status !== "searching" ? (
                  <Text
                    fontSize="xs"
                    lineHeight="1.5"
                    color={EDITORIAL_TOKENS.colors.inkMuted}
                    py={1}
                  >
                    {routeMeta.kind === "detail" && activeBook
                      ? `Quick actions for "${activeBook.title.slice(0, 34)}", or type a command.`
                      : routeMeta.kind === "home" && topReadingEntry
                      ? "Pick a chip below, log pages, or ask where to go next."
                      : "Jump anywhere, log pages, create a shelf, or search by vibe."}
                  </Text>
                ) : (
                  <Stack spacing={2}>
                    {thread.map((msg) => (
                      <Box
                        key={msg.id}
                        alignSelf={msg.role === "user" ? "flex-end" : "flex-start"}
                        maxW="92%"
                      >
                        <Box
                          px={3}
                          py={2}
                          borderRadius={
                            msg.role === "user"
                              ? "14px 14px 4px 14px"
                              : "14px 14px 14px 4px"
                          }
                          bg={
                            msg.role === "user"
                              ? EDITORIAL_TOKENS.colors.accentSoft
                              : EDITORIAL_TOKENS.colors.surface
                          }
                          border="1px solid"
                          borderColor={
                            msg.rateLimited
                              ? EDITORIAL_TOKENS.colors.apricotBorder
                              : msg.role === "user"
                              ? EDITORIAL_TOKENS.colors.borderStrong
                              : EDITORIAL_TOKENS.colors.borderSubtle
                          }
                        >
                          {msg.badge && (
                            <Badge
                              fontSize="9px"
                              px={1.5}
                              py={0}
                              mb={1}
                              borderRadius="full"
                              variant={msg.rateLimited ? "editorialOchre" : "editorialAccent"}
                            >
                              {msg.badge}
                            </Badge>
                          )}
                          <Text
                            fontFamily={
                              msg.role === "assistant"
                                ? EDITORIAL_TOKENS.fonts.serif
                                : EDITORIAL_TOKENS.fonts.body
                            }
                            fontSize="xs"
                            lineHeight="1.45"
                            color={EDITORIAL_TOKENS.colors.ink}
                          >
                            {msg.text}
                          </Text>

                          {/* Inline Confirm / Cancel Guardrail for Proposed Actions */}
                          {msg.proposedAction && (
                            <HStack spacing={1.5} mt={2} flexWrap="wrap">
                              {msg.actionState === "pending" ? (
                                <>
                                  <Button
                                    size="xs"
                                    minH={{ base: "40px", md: "26px" }}
                                    px={3}
                                    borderRadius="full"
                                    variant="editorial"
                                    leftIcon={<Icon as={FiCheck} boxSize={3} />}
                                    onClick={() =>
                                      void handleConfirmPendingAction(
                                        msg.id,
                                        msg.proposedAction!
                                      )
                                    }
                                  >
                                    Confirm
                                  </Button>
                                  <Button
                                    size="xs"
                                    minH={{ base: "40px", md: "26px" }}
                                    px={3}
                                    borderRadius="full"
                                    variant="editorialOutline"
                                    onClick={() => handleCancelPendingAction(msg.id)}
                                  >
                                    Cancel
                                  </Button>
                                </>
                              ) : (
                                <Badge
                                  fontSize="9px"
                                  textTransform="none"
                                  borderRadius="full"
                                  px={2}
                                  py={0.5}
                                  variant={
                                    msg.actionState === "confirmed"
                                      ? "editorialAccent"
                                      : "editorial"
                                  }
                                >
                                  {msg.actionState === "confirmed"
                                    ? "Done"
                                    : "Cancelled"}
                                </Badge>
                              )}
                            </HStack>
                          )}
                        </Box>
                      </Box>
                    ))}
                    {status === "searching" && (
                      <Box
                        alignSelf="flex-start"
                        px={3}
                        py={2}
                        borderRadius="14px 14px 14px 4px"
                        bg={EDITORIAL_TOKENS.colors.surface}
                        border="1px solid"
                        borderColor={EDITORIAL_TOKENS.colors.borderSubtle}
                      >
                        <Text
                          fontSize="xs"
                          fontStyle="italic"
                          color={EDITORIAL_TOKENS.colors.inkMuted}
                        >
                          Checking the Sandcrawler archives&hellip;
                        </Text>
                      </Box>
                    )}
                    <div ref={threadEndRef} />
                  </Stack>
                )}
              </Box>

              {/* Context-Aware Quick-Action Chips */}
              <Wrap spacing={1.5}>
                {quickChips.slice(0, 4).map((chip) => (
                  <WrapItem key={chip.id}>
                    <Button
                      type="button"
                      size="xs"
                      minH={{ base: "40px", md: "28px" }}
                      px={2.5}
                      borderRadius="full"
                      fontSize="11px"
                      fontWeight={600}
                      bg={EDITORIAL_TOKENS.colors.accentSoft}
                      color={EDITORIAL_TOKENS.colors.accent}
                      _hover={{ bg: EDITORIAL_TOKENS.colors.accentSoftHover }}
                      leftIcon={<Icon as={chip.icon} boxSize={3} />}
                      isDisabled={chip.disabled}
                      onClick={chip.onClick}
                    >
                      {chip.label}
                    </Button>
                  </WrapItem>
                ))}
              </Wrap>

              {!isAuthenticated && (
                <Stack
                  spacing={1}
                  px={3}
                  py={2}
                  borderRadius="12px"
                  bg={EDITORIAL_TOKENS.colors.surface}
                  border="1px solid"
                  borderColor={EDITORIAL_TOKENS.colors.border}
                >
                  <Text fontSize="11px" color={EDITORIAL_TOKENS.colors.inkMuted}>
                    Shelf actions, recaps &amp; Wrapped require an account.
                  </Text>
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    alignSelf="flex-start"
                    fontSize="11px"
                    fontWeight={700}
                    color={EDITORIAL_TOKENS.colors.accent}
                    onClick={() => navigateWithPulse("/account/login", "Sign in")}
                  >
                    Sign in to unlock full Jawa AI →
                  </Button>
                </Stack>
              )}

              {/* Unified Input Pill */}
              <Box as="form" onSubmit={handleCommandSubmit}>
                <InputGroup size="md">
                  <Input
                    ref={inputRef}
                    value={command}
                    onChange={(e) => setCommand(e.target.value)}
                    maxLength={MAX_PROMPT_CHARS}
                    placeholder="Ask Jawa, log 20 pages, or navigate…"
                    h={{ base: "46px", md: "38px" }}
                    pl={3.5}
                    pr={{ base: "50px", md: "40px" }}
                    fontSize="xs"
                    borderRadius="full"
                    bg={EDITORIAL_TOKENS.colors.surface}
                    border="1px solid"
                    borderColor={EDITORIAL_TOKENS.colors.border}
                    _placeholder={{ color: EDITORIAL_TOKENS.colors.inkSubtle }}
                    _hover={{ borderColor: EDITORIAL_TOKENS.colors.borderStrong }}
                    _focus={{
                      bg: EDITORIAL_TOKENS.colors.canvas,
                      borderColor: EDITORIAL_TOKENS.colors.accent,
                      boxShadow: "0 0 0 3px var(--editorial-focus-ring)",
                    }}
                    aria-label="Chat with Jawa or run a command"
                  />
                  <InputRightElement h={{ base: "46px", md: "38px" }} w={{ base: "46px", md: "38px" }}>
                    <IconButton
                      type="submit"
                      aria-label={sendCooldownActive ? "Cooling down" : "Send message"}
                      icon={<Icon as={FiArrowUp} boxSize={3.5} />}
                      size="xs"
                      h={{ base: "40px", md: "26px" }}
                      w={{ base: "40px", md: "26px" }}
                      minW={{ base: "40px", md: "26px" }}
                      isRound
                      bg={
                        command.trim() && !sendCooldownActive
                          ? EDITORIAL_TOKENS.colors.accent
                          : EDITORIAL_TOKENS.colors.surfaceHover
                      }
                      color={
                        command.trim() && !sendCooldownActive
                          ? EDITORIAL_TOKENS.colors.accentInk
                          : EDITORIAL_TOKENS.colors.inkSubtle
                      }
                      _hover={{
                        bg: command.trim() && !sendCooldownActive
                          ? EDITORIAL_TOKENS.colors.accentHover
                          : EDITORIAL_TOKENS.colors.surfaceHover,
                      }}
                      isDisabled={
                        !command.trim() ||
                        status === "routing" ||
                        status === "searching" ||
                        sendCooldownActive
                      }
                    />
                  </InputRightElement>
                </InputGroup>
              </Box>
            </Stack>
          </MotionBox>
        )}
      </AnimatePresence>
      <JawaRoamer
        roamEnabled={roamEnabled}
        dockExpanded={expanded}
        hidden={hidden}
      />
    </Box>
  );
}

export default JawaCompanionDock;
