import crypto from "crypto";
import type { IncomingMessage } from "http";
import type { NextApiRequest, NextApiResponse } from "next";

export type RateLimitBucket = "vibe-search" | "book-insights" | "companion" | "chat";

export const MAX_AI_PROMPT_CHARS = 240;
export const JAWA_RATE_LIMIT_MESSAGE =
  "Uttini! Jawa needs a quick breather\u2014try again shortly.";

interface BucketPolicy {
  burstLimit: number;
  burstWindowMs: number;
  dailyLimitGuest: number;
  dailyLimitAuth: number;
  dailyWindowMs: number;
}

const BUCKET_POLICIES: Record<RateLimitBucket, BucketPolicy> = {
  "vibe-search": {
    burstLimit: 3,
    burstWindowMs: 60 * 1000, // 1 minute
    dailyLimitGuest: 15,
    dailyLimitAuth: 25,
    dailyWindowMs: 24 * 60 * 60 * 1000, // 24 hours
  },
  "book-insights": {
    burstLimit: 5,
    burstWindowMs: 60 * 1000, // 1 minute
    dailyLimitGuest: 25,
    dailyLimitAuth: 40,
    dailyWindowMs: 24 * 60 * 60 * 1000, // 24 hours
  },
  /** Summary workloads: recap | match | vibe | characters | versus | wrapped */
  companion: {
    burstLimit: 6,
    burstWindowMs: 60 * 1000, // 1 minute
    dailyLimitGuest: 25,
    dailyLimitAuth: 25,
    dailyWindowMs: 24 * 60 * 60 * 1000, // 24 hours
  },
  /** Separate bucket so chatting never starves cached summaries */
  chat: {
    burstLimit: 12,
    burstWindowMs: 60 * 1000, // 1 minute
    dailyLimitGuest: 60,
    dailyLimitAuth: 60,
    dailyWindowMs: 24 * 60 * 60 * 1000, // 24 hours
  },
};

function getGlobalDailyCap(): number {
  const raw = process.env.AI_DAILY_GLOBAL_CAP?.trim();
  if (!raw) return 500;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return 500;
  return parsed;
}

interface SlidingWindowEntry {
  timestamps: number[];
  lastSeen: number;
}

interface VerifiedTokenCacheEntry {
  uid: string | null;
  expiresAt: number;
}

interface GlobalRateLimitState {
  windows: Map<string, SlidingWindowEntry>;
  tokenCache: Map<string, VerifiedTokenCacheEntry>;
  lastPruneAt: number;
}

const MAX_WINDOW_ENTRIES = 5_000;
const MAX_TOKEN_CACHE_ENTRIES = 1_000;
const PRUNE_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const TOKEN_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const AUTH_VERIFY_TIMEOUT_MS = 2_500;

const globalForRateLimit = globalThis as typeof globalThis & {
  __bookifyRateLimitState?: GlobalRateLimitState;
};

const state: GlobalRateLimitState =
  globalForRateLimit.__bookifyRateLimitState ??
  (globalForRateLimit.__bookifyRateLimitState = {
    windows: new Map<string, SlidingWindowEntry>(),
    tokenCache: new Map<string, VerifiedTokenCacheEntry>(),
    lastPruneAt: Date.now(),
  });

function assertServerOnly(): void {
  if (typeof window !== "undefined") {
    throw new Error("lib/rateLimit.ts is server-only");
  }
}

function pruneExpiredState(now: number): void {
  if (
    now - state.lastPruneAt < PRUNE_INTERVAL_MS &&
    state.windows.size < MAX_WINDOW_ENTRIES
  ) {
    return;
  }
  state.lastPruneAt = now;
  const maxAge = 24 * 60 * 60 * 1000;

  for (const [key, entry] of state.windows.entries()) {
    const fresh = entry.timestamps.filter((ts) => now - ts < maxAge);
    if (fresh.length === 0 || now - entry.lastSeen > maxAge) {
      state.windows.delete(key);
    } else {
      entry.timestamps = fresh;
    }
  }

  if (state.windows.size > MAX_WINDOW_ENTRIES) {
    const overflow = state.windows.size - MAX_WINDOW_ENTRIES;
    let removed = 0;
    for (const key of state.windows.keys()) {
      state.windows.delete(key);
      removed += 1;
      if (removed >= overflow) break;
    }
  }

  for (const [key, entry] of state.tokenCache.entries()) {
    if (now > entry.expiresAt) {
      state.tokenCache.delete(key);
    }
  }
}

function readHeader(
  req: IncomingMessage | NextApiRequest,
  name: string
): string | null {
  const raw = req.headers?.[name.toLowerCase()];
  if (typeof raw === "string") return raw.trim() || null;
  if (Array.isArray(raw) && typeof raw[0] === "string") {
    return raw[0].trim() || null;
  }
  return null;
}

/**
 * Extracts client IP safely from proxy headers (Cloudflare / Netlify / Vercel) or socket.
 */
export function getClientIp(req: IncomingMessage | NextApiRequest): string {
  const cfIp = readHeader(req, "cf-connecting-ip");
  if (cfIp) return cfIp.slice(0, 64);

  const forwarded = readHeader(req, "x-forwarded-for");
  if (forwarded) {
    const first = forwarded
      .split(",")
      .map((part) => part.trim())
      .find(Boolean);
    if (first) return first.slice(0, 64);
  }

  const realIp = readHeader(req, "x-real-ip");
  if (realIp) return realIp.slice(0, 64);

  const remote = req.socket?.remoteAddress?.trim();
  if (remote) return remote.slice(0, 64);

  return "unknown";
}

/**
 * Verifies an optional Firebase ID token via Identity Toolkit REST lookup (cached 10m)
 * so only genuinely authenticated users receive the higher daily quota.
 */
export async function verifyFirebaseBearerToken(
  req: IncomingMessage | NextApiRequest
): Promise<string | null> {
  const authHeader = readHeader(req, "authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;

  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length < 40 || idToken.length > 4096) return null;

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  if (!apiKey) return null;

  const tokenHash = crypto.createHash("sha256").update(idToken).digest("hex");
  const now = Date.now();
  const cached = state.tokenCache.get(tokenHash);
  if (cached && now < cached.expiresAt) {
    return cached.uid;
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(AUTH_VERIFY_TIMEOUT_MS),
      }
    );

    if (!res.ok) {
      cacheTokenResult(tokenHash, null, now + 60_000);
      return null;
    }

    const payload = (await res.json()) as {
      users?: Array<{ localId?: string }>;
    };
    const uid = payload?.users?.[0]?.localId?.trim() || null;
    cacheTokenResult(tokenHash, uid, now + TOKEN_CACHE_TTL_MS);
    return uid;
  } catch {
    return null;
  }
}

function cacheTokenResult(
  tokenHash: string,
  uid: string | null,
  expiresAt: number
): void {
  if (state.tokenCache.size >= MAX_TOKEN_CACHE_ENTRIES) {
    const oldest = state.tokenCache.keys().next().value;
    if (oldest) state.tokenCache.delete(oldest);
  }
  state.tokenCache.set(tokenHash, { uid, expiresAt });
}

export interface RateLimitCheckResult {
  allowed: boolean;
  reason?: "burst" | "daily" | "global";
  retryAfterSeconds: number;
  retryAfterSec: number;
  limit: number;
  remaining: number;
  resetAtUnix: number;
  isAuthenticated: boolean;
}

/**
 * Evaluates and records a sliding-window rate-limit hit for both burst (per minute)
 * and daily (24h) quotas.
 */
export async function checkRateLimit(
  req: IncomingMessage | NextApiRequest,
  bucket: RateLimitBucket
): Promise<RateLimitCheckResult> {
  assertServerOnly();

  const now = Date.now();
  pruneExpiredState(now);

  const policy = BUCKET_POLICIES[bucket];
  const ip = getClientIp(req);
  const uid = await verifyFirebaseBearerToken(req);
  const isAuthenticated = Boolean(uid);

  const identityKey = uid ? `uid:${uid}` : `ip:${ip}`;
  const storeKey = `${bucket}:${identityKey}`;
  const dailyLimit = isAuthenticated
    ? policy.dailyLimitAuth
    : policy.dailyLimitGuest;

  const entry = state.windows.get(storeKey) ?? {
    timestamps: [],
    lastSeen: now,
  };

  // Retain only timestamps inside the 24h rolling window
  const dailyTimestamps = entry.timestamps.filter(
    (ts) => now - ts < policy.dailyWindowMs
  );
  const burstTimestamps = dailyTimestamps.filter(
    (ts) => now - ts < policy.burstWindowMs
  );

  // Check burst limit first
  if (burstTimestamps.length >= policy.burstLimit) {
    const oldestBurst = burstTimestamps[0];
    const retryMs = Math.max(1_000, policy.burstWindowMs - (now - oldestBurst));
    const retryAfterSeconds = Math.ceil(retryMs / 1000);
    entry.timestamps = dailyTimestamps;
    entry.lastSeen = now;
    state.windows.set(storeKey, entry);

    return {
      allowed: false,
      reason: "burst",
      retryAfterSeconds,
      retryAfterSec: retryAfterSeconds,
      limit: policy.burstLimit,
      remaining: 0,
      resetAtUnix: Math.ceil((now + retryMs) / 1000),
      isAuthenticated,
    };
  }

  // Check daily cap
  if (dailyTimestamps.length >= dailyLimit) {
    const oldestDaily = dailyTimestamps[0];
    const retryMs = Math.max(60_000, policy.dailyWindowMs - (now - oldestDaily));
    const retryAfterSeconds = Math.ceil(retryMs / 1000);
    entry.timestamps = dailyTimestamps;
    entry.lastSeen = now;
    state.windows.set(storeKey, entry);

    return {
      allowed: false,
      reason: "daily",
      retryAfterSeconds,
      retryAfterSec: retryAfterSeconds,
      limit: dailyLimit,
      remaining: 0,
      resetAtUnix: Math.ceil((now + retryMs) / 1000),
      isAuthenticated,
    };
  }

  // Check optional global daily safety circuit breaker (AI_DAILY_GLOBAL_CAP)
  const globalCap = getGlobalDailyCap();
  if (globalCap > 0) {
    const globalKey = "global:daily";
    const globalEntry = state.windows.get(globalKey) ?? {
      timestamps: [],
      lastSeen: now,
    };
    const freshGlobal = globalEntry.timestamps.filter(
      (ts) => now - ts < 24 * 60 * 60 * 1000
    );
    if (freshGlobal.length >= globalCap) {
      const oldestGlobal = freshGlobal[0];
      const retryMs = Math.max(60_000, 24 * 60 * 60 * 1000 - (now - oldestGlobal));
      const retryAfterSeconds = Math.ceil(retryMs / 1000);
      globalEntry.timestamps = freshGlobal;
      globalEntry.lastSeen = now;
      state.windows.set(globalKey, globalEntry);

      return {
        allowed: false,
        reason: "global",
        retryAfterSeconds,
        retryAfterSec: retryAfterSeconds,
        limit: globalCap,
        remaining: 0,
        resetAtUnix: Math.ceil((now + retryMs) / 1000),
        isAuthenticated,
      };
    }
    freshGlobal.push(now);
    globalEntry.timestamps = freshGlobal;
    globalEntry.lastSeen = now;
    state.windows.set(globalKey, globalEntry);
  }

  // Record this request
  dailyTimestamps.push(now);
  entry.timestamps = dailyTimestamps;
  entry.lastSeen = now;
  state.windows.set(storeKey, entry);

  const burstRemaining = Math.max(
    0,
    policy.burstLimit - (burstTimestamps.length + 1)
  );
  const dailyRemaining = Math.max(0, dailyLimit - dailyTimestamps.length);

  return {
    allowed: true,
    retryAfterSeconds: 0,
    retryAfterSec: 0,
    limit: dailyLimit,
    remaining: Math.min(burstRemaining, dailyRemaining),
    resetAtUnix: Math.ceil((now + policy.burstWindowMs) / 1000),
    isAuthenticated,
  };
}

/**
 * Enforces rate limits on Next.js API routes, writing standard rate-limit headers
 * and returning a friendly HTTP 429 payload if exceeded.
 */
export async function enforceApiRateLimit(
  req: NextApiRequest,
  res: NextApiResponse,
  bucket: RateLimitBucket
): Promise<boolean> {
  const result = await checkRateLimit(req, bucket);

  res.setHeader("X-RateLimit-Limit", String(result.limit));
  res.setHeader("X-RateLimit-Remaining", String(result.remaining));
  res.setHeader("X-RateLimit-Reset", String(result.resetAtUnix));

  if (!result.allowed) {
    res.setHeader("Retry-After", String(result.retryAfterSeconds));
    res.setHeader("Cache-Control", "no-store");
    const message =
      result.reason === "daily"
        ? "Uttini! You've reached today's Sandcrawler AI limit. Sign in for more daily searches or check back tomorrow."
        : JAWA_RATE_LIMIT_MESSAGE;

    res.status(429).json({
      error: "rate_limited",
      code: "RATE_LIMITED",
      reason: result.reason,
      retryAfterSec: result.retryAfterSeconds,
      retryAfter: result.retryAfterSeconds,
      message,
      books: [],
      queries: [],
    });
    return false;
  }

  return true;
}

// --- Input & Payload Validation Guards ---

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const SAFE_BOOK_ID_REGEX = /^[A-Za-z0-9_-]{1,64}$/;
const INVALID_BOOK_ID_LITERALS = new Set(["undefined", "null", "nan"]);
const SAFE_LANG_REGEX = /^[a-z]{2}$/i;

export function stripControlChars(input: string): string {
  return input.replace(CONTROL_CHARS_REGEX, "").replace(/\s+/g, " ").trim();
}

export function isPlainJsonObject(
  value: unknown
): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Ensures incoming POST requests carry a valid JSON object body.
 */
export function requireJsonBody(
  req: NextApiRequest,
  res: NextApiResponse
): Record<string, unknown> | null {
  const contentType = readHeader(req, "content-type") || "";
  if (contentType && !contentType.toLowerCase().includes("application/json")) {
    res.setHeader("Cache-Control", "no-store");
    res.status(415).json({
      message: "Content-Type must be application/json",
    });
    return null;
  }

  if (!isPlainJsonObject(req.body)) {
    res.setHeader("Cache-Control", "no-store");
    res.status(400).json({
      message: "Invalid JSON request body",
    });
    return null;
  }

  return req.body;
}

export interface PromptValidationResult {
  ok: true;
  value: string;
}

export interface PromptValidationError {
  ok: false;
  message: string;
}

/**
 * Validates and cleans a user AI prompt (rejects empty strings and >240 chars).
 */
export function validateAiPrompt(
  raw: unknown,
  label = "prompt",
  maxChars = MAX_AI_PROMPT_CHARS
): PromptValidationResult | PromptValidationError {
  if (typeof raw !== "string") {
    return { ok: false, message: `Missing or invalid ${label}` };
  }

  const cleaned = stripControlChars(raw);
  if (!cleaned) {
    return { ok: false, message: `Please enter a non-empty ${label}` };
  }

  if (cleaned.length > maxChars) {
    return {
      ok: false,
      message: `Your ${label} must be ${maxChars} characters or fewer`,
    };
  }

  return { ok: true, value: cleaned };
}

export function isValidBookId(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!SAFE_BOOK_ID_REGEX.test(trimmed)) return false;
  return !INVALID_BOOK_ID_LITERALS.has(trimmed.toLowerCase());
}

export function sanitizeLangRestrict(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed === "all") return undefined;
  return SAFE_LANG_REGEX.test(trimmed) ? trimmed : undefined;
}

export function sanitizeStringArray(
  raw: unknown,
  maxItems: number,
  maxItemChars: number
): string[] {
  if (!Array.isArray(raw)) return [];
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const clean = stripControlChars(item).slice(0, maxItemChars);
    if (clean) result.push(clean);
    if (result.length >= maxItems) break;
  }
  return result;
}
