import {
  sanitizeBookHtml,
  searchGoogleBooks,
  type Book,
} from "./googleBooks";

export type AiProvider = "groq" | "openrouter" | "cloudflare";
export type AiWorkload = "chat" | "summary";

export const GROQ_ENDPOINT =
  "https://api.groq.com/openai/v1/chat/completions";
export const OPENROUTER_ENDPOINT =
  "https://openrouter.ai/api/v1/chat/completions";

/**
 * Tier 1 — Groq (Fastest Primary) is strictly pinned to `openai/gpt-oss-20b`
 * (`openai/gpt-oss-120b` is reserved for MarketMatch SG).
 * On 429 or timeout, Groq exits immediately to OpenRouter -> Cloudflare -> local
 * without retrying another Groq model.
 */
export const GROQ_PINNED_MODEL = "openai/gpt-oss-20b" as const;

export function getGroqModelChain(_workload: AiWorkload = "summary"): string[] {
  return [GROQ_PINNED_MODEL];
}

export const GROQ_MODEL_CHAIN = [GROQ_PINNED_MODEL] as const;

/**
 * Tier 2 — OpenRouter (Fallback 1) ordered free-tier cascade.
 * Triggered only on 429, 5xx, or timeout (never on 400 validation errors).
 */
export const OPENROUTER_MODEL_CHAIN = [
  "google/gemma-4-26b-a4b-it:free",
  "nvidia/nemotron-3.5-lightning:free",
  "openrouter/free",
] as const;

/**
 * Tier 3 — Cloudflare Workers AI (Fallback 2) model cascade.
 */
export const CLOUDFLARE_MODEL_CHAIN = [
  "@cf/openai/gpt-oss-120b",
  "@cf/openai/gpt-oss-20b",
] as const;

export type GroqModelId = (typeof GROQ_MODEL_CHAIN)[number];
export type OpenRouterModelId = (typeof OPENROUTER_MODEL_CHAIN)[number];
export type CloudflareModelId = (typeof CLOUDFLARE_MODEL_CHAIN)[number];

export interface GenerateAIJsonOptions {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  /** Optional workload selector to split Groq chat vs summary quota buckets. */
  workload?: AiWorkload;
  /** Optional per-request timeout in ms (defaults to 5.5s for chat, 12s for summary). */
  timeoutMs?: number;
  /** Optional explicit Groq model list override. */
  groqModels?: string[];
  cacheKey?: string;
  cacheTtlSeconds?: number;
  /** Optional structural check; returning false triggers fallback to the next model/provider. */
  validate?: (value: unknown) => boolean;
}

export interface GenerateAIJsonResult<T> {
  data: T;
  model: string;
  provider: AiProvider;
  cached: boolean;
}

export interface BookInsightInput {
  id?: string;
  title: string;
  authors?: string[];
  categories?: string[];
  description?: string | null;
}

export interface BookInsights {
  hook: string;
  bestFor: string[];
  vibes: string[];
  pacing: string;
  similarQueries: string[];
  model: string;
  provider?: AiProvider;
  cached: boolean;
}

export interface VibeQueryResult {
  curatorNote: string;
  queries: string[];
  fallbackGenre?: string;
  model: string;
  provider?: AiProvider;
  cached: boolean;
}

export interface VibeBookSearchResult extends VibeQueryResult {
  books: Book[];
}

interface CacheEntry<T> {
  value: T;
  model: string;
  provider: AiProvider;
  expiresAt: number;
}

interface GlobalAiState {
  aiCache: Map<string, CacheEntry<unknown>>;
  providerCooldownUntil: Record<AiProvider, number>;
  providerKeyFingerprint: Record<AiProvider, string>;
}

const REQUEST_TIMEOUT_MS = 12_000;
const CHAT_REQUEST_TIMEOUT_MS = 5_500;
const MAX_SYNOPSIS_CHARS = 300;
const MAX_PROMPT_CHARS = 240;
const MIN_ALLOWED_MAX_TOKENS = 150;
const MAX_ALLOWED_MAX_TOKENS = 500;
const DEFAULT_INSIGHT_TTL_SECONDS = 60 * 60 * 24; // 24 hours
const DEFAULT_VIBE_TTL_SECONDS = 60 * 60 * 6; // 6 hours
const MAX_CACHE_ENTRIES = 300;
const FIRESTORE_CACHE_TIMEOUT_MS = 2_500;

const AUTH_OR_BILLING_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes
const RATE_LIMIT_COOLDOWN_MS = 60 * 1000; // 60 seconds

const DEFAULT_PROVIDER_ORDER: readonly AiProvider[] = [
  "groq",
  "openrouter",
  "cloudflare",
];

const globalForAi = globalThis as typeof globalThis & {
  __bookifyMultiProviderAiState?: GlobalAiState;
};

const sharedState: GlobalAiState =
  globalForAi.__bookifyMultiProviderAiState ??
  (globalForAi.__bookifyMultiProviderAiState = {
    aiCache: new Map<string, CacheEntry<unknown>>(),
    providerCooldownUntil: { groq: 0, openrouter: 0, cloudflare: 0 },
    providerKeyFingerprint: { groq: "", openrouter: "", cloudflare: "" },
  });

const aiCache = sharedState.aiCache;
const providerCooldownUntil = sharedState.providerCooldownUntil;
const providerKeyFingerprint = sharedState.providerKeyFingerprint;

function assertServerOnly(): void {
  if (typeof window !== "undefined") {
    throw new Error("lib/ai.ts is server-only and cannot be called in the browser");
  }
}

export function hasGroqKey(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

export function hasOpenRouterKey(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

export function hasCloudflareAiKey(): boolean {
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
      process.env.CLOUDFLARE_API_TOKEN?.trim()
  );
}

export function hasAnyAiKey(): boolean {
  return hasGroqKey() || hasOpenRouterKey() || hasCloudflareAiKey();
}

function getProviderFingerprint(provider: AiProvider): string {
  switch (provider) {
    case "groq": {
      const k = process.env.GROQ_API_KEY?.trim() || "";
      return `${k.length}:${k.slice(-4)}`;
    }
    case "openrouter": {
      const k = process.env.OPENROUTER_API_KEY?.trim() || "";
      return `${k.length}:${k.slice(-4)}`;
    }
    case "cloudflare": {
      const id = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || "";
      const tok = process.env.CLOUDFLARE_API_TOKEN?.trim() || "";
      return `${id.slice(-4)}:${tok.length}:${tok.slice(-4)}`;
    }
  }
}

function isProviderConfigured(provider: AiProvider): boolean {
  switch (provider) {
    case "groq":
      return hasGroqKey();
    case "openrouter":
      return hasOpenRouterKey();
    case "cloudflare":
      return hasCloudflareAiKey();
  }
}

export function getConfiguredProviderOrder(): AiProvider[] {
  const rawOrder = (process.env.AI_PROVIDER_ORDER || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(
      (item): item is AiProvider =>
        item === "groq" || item === "openrouter" || item === "cloudflare"
    );

  const ordered: AiProvider[] =
    rawOrder.length > 0 ? Array.from(new Set(rawOrder)) : [...DEFAULT_PROVIDER_ORDER];

  for (const fallback of DEFAULT_PROVIDER_ORDER) {
    if (!ordered.includes(fallback)) ordered.push(fallback);
  }

  return ordered.filter((provider) => {
    const configured = isProviderConfigured(provider);
    if (configured) {
      const fp = getProviderFingerprint(provider);
      if (providerKeyFingerprint[provider] !== fp) {
        providerKeyFingerprint[provider] = fp;
        providerCooldownUntil[provider] = 0;
      }
    }
    return configured;
  });
}

function getFromCache<T>(
  key: string
): { value: T; model: string; provider: AiProvider } | null {
  const entry = aiCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    aiCache.delete(key);
    return null;
  }
  // Refresh LRU recency
  aiCache.delete(key);
  aiCache.set(key, entry);
  return {
    value: entry.value as T,
    model: entry.model,
    provider: entry.provider,
  };
}

function writeToCache<T>(
  key: string,
  value: T,
  model: string,
  provider: AiProvider,
  ttlSeconds: number
): void {
  if (ttlSeconds <= 0) return;
  if (aiCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = aiCache.keys().next().value;
    if (oldest) aiCache.delete(oldest);
  }
  aiCache.set(key, {
    value,
    model,
    provider,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export function clearAiCache(): void {
  aiCache.clear();
}

function normalizeCacheKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function clampMaxTokens(maxTokens?: number): number {
  const requested =
    typeof maxTokens === "number" && Number.isFinite(maxTokens)
      ? Math.round(maxTokens)
      : 450;
  return Math.min(
    MAX_ALLOWED_MAX_TOKENS,
    Math.max(MIN_ALLOWED_MAX_TOKENS, requested)
  );
}

function truncateText(text: string, maxChars: number): string {
  const clean = text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1).trimEnd()}…`;
}

class ProviderHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ProviderHttpError";
    this.status = status;
  }
}

function extractStatusCode(error: unknown): number | null {
  if (error instanceof ProviderHttpError) return error.status;
  if (!error || typeof error !== "object") return null;
  const err = error as { status?: number; statusCode?: number };
  if (typeof err.status === "number") return err.status;
  if (typeof err.statusCode === "number") return err.statusCode;
  return null;
}

function isAuthOrBillingError(error: unknown): boolean {
  const status = extractStatusCode(error);
  return status === 401 || status === 402 || status === 403;
}

function isRateLimitError(error: unknown): boolean {
  const status = extractStatusCode(error);
  if (status === 429) return true;
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return msg.includes("rate limit") || msg.includes("too many requests");
}

function isRetryableFallbackError(error: unknown): boolean {
  if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
    return true;
  }
  const status = extractStatusCode(error);
  if (status === 400 || status === 404 || status === 422) return false;
  if (status === 429) return true;
  if (typeof status === "number" && status >= 500) return true;
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return msg.includes("timeout") || msg.includes("timed out") || msg.includes("rate limit");
}

function formatErrorSummary(error: unknown): string {
  if (error instanceof ProviderHttpError) {
    return `HTTP ${error.status}: ${error.message}`;
  }
  if (error instanceof Error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return `timeout after ${REQUEST_TIMEOUT_MS}ms`;
    }
    return error.message;
  }
  return String(error);
}

/**
 * Extracts text content from an OpenAI-compatible chat completion response.
 */
function extractChatMessageText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const root = payload as {
    choices?: Array<{
      message?: {
        content?:
          | string
          | Array<{ type?: string; text?: string } | string>
          | null;
      };
    }>;
    result?: { response?: string };
  };

  const content = root.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && typeof part.text === "string") {
          return part.text;
        }
        return "";
      })
      .join("")
      .trim();
  }

  // Fallback for Cloudflare native response shape if ever returned
  if (typeof root.result?.response === "string") {
    return root.result.response;
  }

  return "";
}

/**
 * Strips markdown code fences and reasoning tags, parses JSON, and validates
 * that the result is a non-null JSON object/array satisfying optional `validate`.
 */
export function parseSafeAIJson<T>(
  rawContent: string,
  providerLabel: string,
  validate?: (value: unknown) => boolean
): T {
  // Remove reasoning blocks (e.g. <think>...</think>) if a model emits them
  const withoutThinking = rawContent
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim();

  // Strip wrapping markdown code fences (```json ... ``` or ``` ... ```)
  const fenceMatch = withoutThinking.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = (fenceMatch ? fenceMatch[1] : withoutThinking).trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
      } catch {
        throw new Error(`${providerLabel} returned malformed JSON`);
      }
    } else {
      throw new Error(`${providerLabel} response did not contain a JSON object`);
    }
  }

  if (parsed === null || typeof parsed !== "object") {
    throw new Error(`${providerLabel} JSON output must be an object or array`);
  }

  if (validate && !validate(parsed)) {
    throw new Error(`${providerLabel} JSON output failed schema validation`);
  }

  return parsed as T;
}

async function callOpenAICompatibleEndpoint<T>(params: {
  provider: AiProvider;
  endpoint: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  model: string;
  timeoutMs?: number;
  validate?: (value: unknown) => boolean;
}): Promise<{ data: T; model: string }> {
  const {
    provider,
    endpoint,
    headers,
    body,
    model,
    timeoutMs = REQUEST_TIMEOUT_MS,
    validate,
  } = params;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    let detail = response.statusText || "Request failed";
    try {
      const errText = (await response.text()).slice(0, 300);
      if (errText) {
        try {
          const errJson = JSON.parse(errText) as {
            error?: { message?: string } | string;
            errors?: Array<{ message?: string }>;
            message?: string;
          };
          const extracted =
            (typeof errJson.error === "string"
              ? errJson.error
              : errJson.error?.message) ||
            errJson.errors?.[0]?.message ||
            errJson.message;
          if (extracted) detail = extracted;
        } catch {
          detail = errText.replace(/\s+/g, " ").trim();
        }
      }
    } catch {
      // Ignore body read error
    }
    throw new ProviderHttpError(response.status, detail.slice(0, 220));
  }

  const payload = (await response.json()) as unknown;
  const text = extractChatMessageText(payload);

  if (!text || !text.trim()) {
    throw new Error(`Empty response from ${provider} (${model})`);
  }

  const parsed = parseSafeAIJson<T>(text, `${provider} (${model})`, validate);
  return { data: parsed, model };
}

async function runGroqTier<T>(
  options: GenerateAIJsonOptions
): Promise<{ data: T; model: string }> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Primary AI provider is not configured");
  }

  const {
    systemPrompt,
    userPrompt,
    temperature = 0.4,
    maxTokens = 450,
    workload = "summary",
    timeoutMs,
    validate,
  } = options;
  const cappedTokens = clampMaxTokens(maxTokens);
  const effectiveTimeoutMs =
    timeoutMs ?? (workload === "chat" ? CHAT_REQUEST_TIMEOUT_MS : REQUEST_TIMEOUT_MS);

  try {
    const result = await callOpenAICompatibleEndpoint<T>({
      provider: "groq",
      endpoint: GROQ_ENDPOINT,
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      model: GROQ_PINNED_MODEL,
      timeoutMs: effectiveTimeoutMs,
      validate,
      body: {
        model: GROQ_PINNED_MODEL,
        temperature,
        max_tokens: cappedTokens,
        max_completion_tokens: cappedTokens,
        response_format: { type: "json_object" },
        reasoning_effort: "low",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      },
    });

    providerCooldownUntil.groq = 0;
    return result;
  } catch (error) {
    console.warn(
      `[AI] groq (${GROQ_PINNED_MODEL}) failed: ${formatErrorSummary(error)}`
    );

    if (isAuthOrBillingError(error)) {
      providerCooldownUntil.groq = Date.now() + AUTH_OR_BILLING_COOLDOWN_MS;
    } else if (isRateLimitError(error)) {
      providerCooldownUntil.groq = Date.now() + RATE_LIMIT_COOLDOWN_MS;
    }

    throw error instanceof Error
      ? error
      : new Error(`Groq (${GROQ_PINNED_MODEL}) failed`);
  }
}

async function runOpenRouterTier<T>(
  options: GenerateAIJsonOptions
): Promise<{ data: T; model: string }> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Secondary AI provider is not configured");
  }

  const {
    systemPrompt,
    userPrompt,
    temperature = 0.4,
    maxTokens = 450,
    workload = "summary",
    timeoutMs,
    validate,
  } = options;
  const cappedTokens = clampMaxTokens(maxTokens);
  const effectiveTimeoutMs =
    timeoutMs ?? (workload === "chat" ? CHAT_REQUEST_TIMEOUT_MS + 1_500 : REQUEST_TIMEOUT_MS);

  const referer =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";

  let lastError: unknown = null;
  let sawOnlyRateLimits = true;

  for (const model of OPENROUTER_MODEL_CHAIN) {
    try {
      const result = await callOpenAICompatibleEndpoint<T>({
        provider: "openrouter",
        endpoint: OPENROUTER_ENDPOINT,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "HTTP-Referer": referer,
          "X-Title": "JawaShelf",
        },
        model,
        timeoutMs: effectiveTimeoutMs,
        validate,
        body: {
          model,
          temperature,
          max_tokens: cappedTokens,
          messages: [
            {
              role: "system",
              content: `${systemPrompt}\n\nIMPORTANT: Return ONLY a single valid JSON object with no markdown fences or extra commentary.`,
            },
            { role: "user", content: userPrompt },
          ],
        },
      });

      providerCooldownUntil.openrouter = 0;
      return result;
    } catch (error) {
      lastError = error;
      console.warn(
        `[AI] openrouter (${model}) failed: ${formatErrorSummary(error)}`
      );

      if (isAuthOrBillingError(error)) {
        providerCooldownUntil.openrouter =
          Date.now() + AUTH_OR_BILLING_COOLDOWN_MS;
        sawOnlyRateLimits = false;
        break;
      }

      if (!isRateLimitError(error)) {
        sawOnlyRateLimits = false;
      }
    }
  }

  if (sawOnlyRateLimits && lastError) {
    providerCooldownUntil.openrouter = Date.now() + RATE_LIMIT_COOLDOWN_MS;
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("OpenRouter failed");
}

async function runCloudflareTier<T>(
  options: GenerateAIJsonOptions
): Promise<{ data: T; model: string }> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) {
    throw new Error("Fallback AI provider is not configured");
  }

  const {
    systemPrompt,
    userPrompt,
    temperature = 0.4,
    maxTokens = 450,
    validate,
  } = options;
  const cappedTokens = clampMaxTokens(maxTokens);

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    accountId
  )}/ai/v1/chat/completions`;

  let lastError: unknown = null;
  let sawOnlyRateLimits = true;

  for (const model of CLOUDFLARE_MODEL_CHAIN) {
    try {
      const result = await callOpenAICompatibleEndpoint<T>({
        provider: "cloudflare",
        endpoint,
        headers: {
          Authorization: `Bearer ${apiToken}`,
        },
        model,
        validate,
        body: {
          model,
          temperature,
          max_tokens: cappedTokens,
          messages: [
            {
              role: "system",
              content: `${systemPrompt}\n\nIMPORTANT: Return ONLY a single valid JSON object with no markdown fences or extra commentary.`,
            },
            { role: "user", content: userPrompt },
          ],
        },
      });

      providerCooldownUntil.cloudflare = 0;
      return result;
    } catch (error) {
      lastError = error;
      console.warn(
        `[AI] cloudflare (${model}) failed: ${formatErrorSummary(error)}`
      );

      if (isAuthOrBillingError(error)) {
        providerCooldownUntil.cloudflare =
          Date.now() + AUTH_OR_BILLING_COOLDOWN_MS;
        sawOnlyRateLimits = false;
        break;
      }

      if (!isRateLimitError(error)) {
        sawOnlyRateLimits = false;
      }
    }
  }

  if (sawOnlyRateLimits && lastError) {
    providerCooldownUntil.cloudflare = Date.now() + RATE_LIMIT_COOLDOWN_MS;
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Cloudflare Workers AI models failed");
}

/**
 * Resilient multi-provider JSON completion cascading across:
 *   1. Groq (Primary, strictly pinned) -> openai/gpt-oss-20b (no intra-Groq retries)
 *   2. OpenRouter (Fallback 1) -> google/gemma-4-26b-a4b-it:free, nvidia/nemotron-3.5-lightning:free, openrouter/free
 *   3. Cloudflare Workers AI (Fallback 2) -> @cf/openai/gpt-oss-120b, @cf/openai/gpt-oss-20b
 *
 * Automatically exits Groq straight to OpenRouter -> Cloudflare -> local on 429,
 * timeout, 5xx, empty replies, or invalid JSON (aborts chain on HTTP 400).
 */
export async function generateAIJson<T>(
  options: GenerateAIJsonOptions
): Promise<GenerateAIJsonResult<T>> {
  assertServerOnly();

  const { cacheKey, cacheTtlSeconds = 0 } = options;

  if (cacheKey) {
    const cached = getFromCache<T>(cacheKey);
    if (cached) {
      return {
        data: cached.value,
        model: cached.model,
        provider: cached.provider,
        cached: true,
      };
    }
  }

  const configuredProviders = getConfiguredProviderOrder();
  if (configuredProviders.length === 0) {
    throw new Error("AI service is not configured.");
  }

  const now = Date.now();
  const readyProviders = configuredProviders.filter(
    (provider) => providerCooldownUntil[provider] <= now
  );
  const providersToTry =
    readyProviders.length > 0 ? readyProviders : configuredProviders;

  let lastError: unknown = null;

  for (let i = 0; i < providersToTry.length; i += 1) {
    const provider = providersToTry[i];
    const nextProvider = providersToTry[i + 1];

    try {
      const result =
        provider === "groq"
          ? await runGroqTier<T>(options)
          : provider === "openrouter"
          ? await runOpenRouterTier<T>(options)
          : await runCloudflareTier<T>(options);

      console.info(`[AI] Served by ${provider} (${result.model})`);

      if (cacheKey && cacheTtlSeconds > 0) {
        writeToCache(
          cacheKey,
          result.data,
          result.model,
          provider,
          cacheTtlSeconds
        );
      }

      return {
        data: result.data,
        model: result.model,
        provider,
        cached: false,
      };
    } catch (error) {
      lastError = error;
      if (extractStatusCode(error) === 400) {
        console.warn(`[AI] Provider "${provider}" returned HTTP 400; aborting fallback chain.`);
        break;
      }
      if (nextProvider) {
        console.warn(
          `[AI] Provider "${provider}" exhausted; falling back to "${nextProvider}".`
        );
      } else {
        console.warn(
          `[AI] Provider "${provider}" exhausted; no remaining fallback providers.`
        );
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All configured AI providers failed to generate a response");
}

function toStringArray(value: unknown, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .slice(0, maxItems);
}

function buildInsightsCacheKey(book: {
  id?: string;
  title?: string;
  authors?: string[];
}): string {
  const cleanId = book.id?.trim();
  if (cleanId) return `insights:id:${cleanId}`;
  const title = truncateText(book.title || "Untitled", 120);
  const firstAuthor = (book.authors ?? []).filter(Boolean)[0] || "";
  return `insights:meta:${normalizeCacheKey(`${title}|${firstAuthor}`)}`;
}

function readFirestoreString(
  fields: Record<string, { stringValue?: string }>,
  key: string
): string {
  const val = fields?.[key]?.stringValue;
  return typeof val === "string" ? val.trim() : "";
}

function readFirestoreStringArray(
  fields: Record<
    string,
    { arrayValue?: { values?: Array<{ stringValue?: string }> } }
  >,
  key: string,
  maxItems: number
): string[] {
  const values = fields?.[key]?.arrayValue?.values;
  if (!Array.isArray(values)) return [];
  return values
    .map((item) =>
      typeof item?.stringValue === "string" ? item.stringValue.trim() : ""
    )
    .filter(Boolean)
    .slice(0, maxItems);
}

/**
 * Checks the shared global cache (in-memory server LRU + public Firestore
 * `bookInsights/{bookId}` document) so subsequent visitors get instant results
 * with 0 AI tokens used.
 */
export async function getSharedBookInsights(book: {
  id?: string;
  title?: string;
  authors?: string[];
}): Promise<BookInsights | null> {
  assertServerOnly();

  const cacheKey = buildInsightsCacheKey(book);
  const memHit = getFromCache<{
    hook?: unknown;
    bestFor?: unknown;
    vibes?: unknown;
    pacing?: unknown;
    similarQueries?: unknown;
  }>(cacheKey);

  if (memHit) {
    const data = memHit.value;
    if (typeof data.hook === "string" && data.hook.trim()) {
      return {
        hook: data.hook.trim(),
        bestFor: toStringArray(data.bestFor, 4),
        vibes: toStringArray(data.vibes, 5),
        pacing:
          typeof data.pacing === "string" && data.pacing.trim()
            ? data.pacing.trim()
            : "Steady",
        similarQueries: toStringArray(data.similarQueries, 4),
        model: memHit.model,
        provider: memHit.provider,
        cached: true,
      };
    }
  }

  const cleanId = book.id?.trim();
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  if (!cleanId || !projectId || !/^[A-Za-z0-9_-]{1,64}$/.test(cleanId)) {
    return null;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/bookInsights/${encodeURIComponent(
      cleanId
    )}`;

    const res = await fetch(url, {
      method: "GET",
      signal: AbortSignal.timeout(FIRESTORE_CACHE_TIMEOUT_MS),
    });

    if (!res.ok) return null;

    const docJson = (await res.json()) as {
      fields?: Record<string, Record<string, unknown>>;
    };
    const fields = docJson?.fields;
    if (!fields) return null;

    const hook = readFirestoreString(
      fields as Record<string, { stringValue?: string }>,
      "hook"
    );
    if (!hook) return null;

    const bestFor = readFirestoreStringArray(
      fields as Record<
        string,
        { arrayValue?: { values?: Array<{ stringValue?: string }> } }
      >,
      "bestFor",
      4
    );
    const vibes = readFirestoreStringArray(
      fields as Record<
        string,
        { arrayValue?: { values?: Array<{ stringValue?: string }> } }
      >,
      "vibes",
      5
    );
    const pacing =
      readFirestoreString(
        fields as Record<string, { stringValue?: string }>,
        "pacing"
      ) || "Steady";
    const similarQueries = readFirestoreStringArray(
      fields as Record<
        string,
        { arrayValue?: { values?: Array<{ stringValue?: string }> } }
      >,
      "similarQueries",
      4
    );

    const normalized = { hook, bestFor, vibes, pacing, similarQueries };
    writeToCache(
      cacheKey,
      normalized,
      "firestore-cache",
      "groq",
      DEFAULT_INSIGHT_TTL_SECONDS
    );

    return {
      ...normalized,
      model: "firestore-cache",
      cached: true,
    };
  } catch {
    return null;
  }
}

/**
 * Checks whether a mood prompt already has a warm server-side cache entry (0 AI tokens).
 */
export function isVibePromptCached(userPrompt: string): boolean {
  assertServerOnly();
  const cleaned = truncateText(userPrompt || "", MAX_PROMPT_CHARS);
  if (!cleaned) return false;
  const cacheKey = `vibe:v2:${normalizeCacheKey(cleaned)}`;
  return getFromCache(cacheKey) !== null;
}

/**
 * Generates concise, spoiler-free literary insights for a book.
 * Strips input strictly to title, top authors, top categories, and a <=300 char synopsis.
 */
export async function generateBookInsights(
  book: BookInsightInput
): Promise<BookInsights> {
  const title = truncateText(book.title || "Untitled", 120);
  const authors = (book.authors ?? []).filter(Boolean).slice(0, 2);
  const categories = (book.categories ?? []).filter(Boolean).slice(0, 3);
  const synopsis = truncateText(
    sanitizeBookHtml(book.description || ""),
    MAX_SYNOPSIS_CHARS
  );

  const shared = await getSharedBookInsights({
    id: book.id,
    title,
    authors,
  });
  if (shared) {
    return shared;
  }

  const cacheKey = buildInsightsCacheKey({
    id: book.id,
    title,
    authors,
  });

  const systemPrompt =
    'You are an editorial book curator. Output ONLY valid JSON with keys: "hook" (1-2 engaging spoiler-free sentences), "bestFor" (3 concise reader profiles), "vibes" (3-4 short mood tags), "pacing" (short label like "Slow-burn & atmospheric" or "Fast-paced page-turner"), "similarQueries" (3 short Google Books search queries for similar books). Never include spoilers.';

  const minimalPayload = [
    `Title: ${title}`,
    authors.length ? `Author: ${authors.join(", ")}` : null,
    categories.length ? `Categories: ${categories.join(", ")}` : null,
    synopsis ? `Synopsis: ${synopsis}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const { data, model, provider, cached } = await generateAIJson<{
    hook?: unknown;
    bestFor?: unknown;
    vibes?: unknown;
    pacing?: unknown;
    similarQueries?: unknown;
  }>({
    systemPrompt,
    userPrompt: minimalPayload,
    maxTokens: 450,
    temperature: 0.45,
    cacheKey,
    cacheTtlSeconds: DEFAULT_INSIGHT_TTL_SECONDS,
    validate: (val) => {
      if (!val || typeof val !== "object" || Array.isArray(val)) return false;
      const obj = val as Record<string, unknown>;
      return (
        typeof obj.hook === "string" ||
        Array.isArray(obj.bestFor) ||
        Array.isArray(obj.vibes)
      );
    },
  });

  return {
    hook:
      typeof data.hook === "string" && data.hook.trim()
        ? data.hook.trim()
        : `A compelling read in ${categories[0] || "literature"} by ${
            authors[0] || "its author"
          }.`,
    bestFor: toStringArray(data.bestFor, 4),
    vibes: toStringArray(data.vibes, 5),
    pacing:
      typeof data.pacing === "string" && data.pacing.trim()
        ? data.pacing.trim()
        : "Steady",
    similarQueries: toStringArray(data.similarQueries, 4),
    model,
    provider,
    cached,
  };
}

const FILLER_QUERY_WORDS = new Set([
  "best",
  "top",
  "popular",
  "good",
  "great",
  "books",
  "book",
  "about",
  "like",
  "similar",
  "to",
  "with",
  "for",
  "under",
  "over",
  "short",
  "long",
  "pages",
  "page",
  "and",
  "or",
  "the",
  "a",
  "an",
  "in",
  "on",
  "of",
  "that",
  "feel",
  "vibe",
  "mood",
  "read",
  "reading",
]);

const BROAD_GENRE_FALLBACKS: Array<{ pattern: RegExp; query: string }> = [
  {
    pattern: /cozy|rainy|rain|tea|bookstore|village|cottage/i,
    query: "cozy mystery",
  },
  {
    pattern: /mystery|detective|whodunit|murder|locked room/i,
    query: "mystery novel",
  },
  {
    pattern: /thriller|suspense|twist|crime|noir/i,
    query: "psychological thriller",
  },
  {
    pattern: /gothic|haunted|dark academia|vampire|ghost/i,
    query: "gothic fiction",
  },
  {
    pattern: /fantasy|magic|dragon|fae|kingdom|witch/i,
    query: "fantasy novel",
  },
  {
    pattern: /sci-?fi|science fiction|space|cyberpunk|dystop|future/i,
    query: "science fiction",
  },
  {
    pattern: /romance|love|heartwarming|romcom|historical romance/i,
    query: "romance novel",
  },
  {
    pattern: /japan|tokyo|kyoto|murakami|korean|seoul/i,
    query: "Japanese literature",
  },
  {
    pattern: /philosoph|existential|meaning|stoic|essay/i,
    query: "philosophical fiction",
  },
  {
    pattern: /creativ|art|habit|productivity|psychology|self/i,
    query: "creativity psychology",
  },
  {
    pattern: /history|historical|war|biography|memoir/i,
    query: "historical fiction",
  },
  {
    pattern: /clair obscur|expedition 33|belle epoque|painted/i,
    query: "surreal French fantasy",
  },
  {
    pattern: /interstellar|arrival|dune|blade runner/i,
    query: "philosophical space sci-fi",
  },
  {
    pattern: /ghibli|miyazaki|spirited away|howl/i,
    query: "whimsical cozy fantasy",
  },
  {
    pattern: /souls|elden ring|bloodborne|hollow knight/i,
    query: "dark mythic fantasy",
  },
  { pattern: /horror|creepy|eerie|chilling/i, query: "horror fiction" },
];

/**
 * Cleans an AI-generated Google Books search string so it never contains broken
 * operators (`length:short`, `subject:cozy_mystery`, `AND`), page counts, or underscores.
 */
function sanitizeVibeQuery(raw: string): string {
  const cleaned = raw
    .replace(
      /\b(?:length|pages|pagecount|rating|mood|vibe|tag|genre|time|year|format)\s*:\s*[^\s]+/gi,
      " "
    )
    .replace(/\b(?:subject|inauthor|intitle|inpublisher)\s*:\s*/gi, "")
    .replace(
      /\b(?:under|below|less than|around|over)?\s*\d+\s*(?:pages?|pp)\b/gi,
      " "
    )
    .replace(/[_"'`<>()[\]{}]+/g, " ")
    .replace(/\b(?:AND|OR|NOT)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";
  const words = cleaned.split(" ").filter(Boolean).slice(0, 4);
  return words.join(" ").trim();
}

/**
 * Extracts a reliable broad fallback query from a reader prompt or genre hint.
 */
function deriveBroadFallbackQueries(
  userPrompt: string,
  fallbackGenre?: string
): string[] {
  const candidates: string[] = [];

  if (fallbackGenre) {
    const cleanGenre = sanitizeVibeQuery(fallbackGenre);
    if (cleanGenre) candidates.push(cleanGenre);
  }

  for (const rule of BROAD_GENRE_FALLBACKS) {
    if (rule.pattern.test(userPrompt)) {
      candidates.push(rule.query);
    }
  }

  const keywords = sanitizeVibeQuery(userPrompt)
    .split(" ")
    .filter((w) => w.length > 2 && !FILLER_QUERY_WORDS.has(w.toLowerCase()));

  if (keywords.length >= 2) {
    candidates.push(keywords.slice(0, 2).join(" "));
  }
  if (keywords.length >= 1) {
    candidates.push(`${keywords[0]} novel`);
  }

  candidates.push("literary fiction novel");

  return Array.from(new Set(candidates.map((q) => q.trim()).filter(Boolean)));
}

/**
 * Translates a reader's natural-language mood or request into 3–4 simple,
 * reliable Google Books search terms plus a short editorial curator note.
 */
export async function vibeToBookQueries(
  userPrompt: string
): Promise<VibeQueryResult> {
  const cleanedPrompt = truncateText(userPrompt || "", MAX_PROMPT_CHARS);
  if (!cleanedPrompt) {
    throw new Error("A non-empty reader prompt is required");
  }

  const cacheKey = `vibe:v2:${normalizeCacheKey(cleanedPrompt)}`;

  const systemPrompt = [
    "You are Jawa, a warm literary curator translating reader moods AND cross-media seeds (movies, anime, video games, TV shows, or songs) into Google Books search terms.",
    "When a user names a movie, anime, game, or song (e.g. 'Clair Obscur: Expedition 33', 'Interstellar', 'Studio Ghibli'), translate its core themes, emotional tone, and setting into literary book queries—never just echo the media title verbatim.",
    "Return ONLY valid JSON with keys:",
    '- "curatorNote": 1-2 warm, concise editorial sentences (under 45 words total) framing the reading mood or cross-media bridge.',
    '- "queries": array of 3 to 4 simple, clean 2-to-4 word search phrases (e.g. "cozy mystery rain", "surreal dark fantasy", "time dilation sci-fi", "philosophical space novel").',
    '- "fallbackGenre": a single broad 1-to-2 word genre fallback (e.g. "cozy mystery", "literary fiction", "science fiction").',
    'STRICT RULES for "queries":',
    "- NEVER use search operators (no subject:, inauthor:, intitle:, length:, pages:, AND, OR).",
    "- NEVER use underscores (no cozy_mystery).",
    '- NEVER include page counts or length words (no "under 250 pages", "short novella").',
    '- NEVER include filler words like "best", "top", "popular", or "books".',
  ].join("\n");

  const { data, model, provider, cached } = await generateAIJson<{
    curatorNote?: unknown;
    queries?: unknown;
    fallbackGenre?: unknown;
  }>({
    systemPrompt,
    userPrompt: `Reader request: ${cleanedPrompt}`,
    maxTokens: 350,
    temperature: 0.45,
    cacheKey,
    cacheTtlSeconds: DEFAULT_VIBE_TTL_SECONDS,
    validate: (val) => {
      if (!val || typeof val !== "object" || Array.isArray(val)) return false;
      const obj = val as Record<string, unknown>;
      return Array.isArray(obj.queries) || typeof obj.curatorNote === "string";
    },
  });

  const fallbackGenre =
    typeof data.fallbackGenre === "string"
      ? sanitizeVibeQuery(data.fallbackGenre)
      : undefined;

  const sanitizedQueries = Array.from(
    new Set(
      toStringArray(data.queries, 6)
        .map(sanitizeVibeQuery)
        .filter((q) => q.length >= 3)
    )
  ).slice(0, 4);

  const fallbackPool = deriveBroadFallbackQueries(cleanedPrompt, fallbackGenre);
  const finalQueries =
    sanitizedQueries.length > 0 ? sanitizedQueries : fallbackPool.slice(0, 3);

  return {
    curatorNote:
      typeof data.curatorNote === "string" && data.curatorNote.trim()
        ? data.curatorNote.trim()
        : `Curated selections inspired by "${cleanedPrompt}".`,
    queries: finalQueries,
    fallbackGenre: fallbackGenre || fallbackPool[0],
    model,
    provider,
    cached,
  };
}

/**
 * End-to-end verified mood discovery: converts a prompt to clean 2-4 word Google Books
 * queries via the resilient multi-provider AI client (Groq -> OpenRouter -> Cloudflare),
 * verifies every book has a cover and real author, and guarantees a rich shelf via
 * automatic broad-genre fallback if strict queries return fewer than 6 verified editions.
 */
export async function searchBooksByVibe(
  userPrompt: string,
  options?: { maxPerQuery?: number; langRestrict?: string }
): Promise<VibeBookSearchResult> {
  const vibeResult = await vibeToBookQueries(userPrompt);
  const maxPerQuery = options?.maxPerQuery ?? 6;
  const langRestrict = options?.langRestrict ?? "en";

  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const verifiedBooks: Book[] = [];

  const appendUniqueBooks = (books: Book[]) => {
    for (const book of books) {
      if (seenIds.has(book.id)) continue;
      const sig = `${book.title.toLowerCase().replace(/[^a-z0-9]/g, "")}::${(
        book.authors[0] || ""
      ).toLowerCase()}`;
      if (seenSignatures.has(sig)) continue;

      seenIds.add(book.id);
      seenSignatures.add(sig);
      verifiedBooks.push(book);
    }
  };

  const settled = await Promise.allSettled(
    vibeResult.queries.map((query) =>
      searchGoogleBooks({
        query,
        orderBy: "relevance",
        printType: "books",
        langRestrict,
        strictQuality: true,
        targetCount: maxPerQuery,
      })
    )
  );

  for (const outcome of settled) {
    if (outcome.status === "fulfilled") {
      appendUniqueBooks(outcome.value.books);
    }
  }

  // Fallback Guarantee: if strict AI queries return fewer than 6 verified books,
  // automatically broaden with primary genre/keyword queries so the shelf is never sparse.
  if (verifiedBooks.length < 6) {
    const broadFallbacks = deriveBroadFallbackQueries(
      userPrompt,
      vibeResult.fallbackGenre
    ).filter(
      (q) =>
        !vibeResult.queries.some(
          (existing) => existing.toLowerCase() === q.toLowerCase()
        )
    );

    for (const fallbackQuery of broadFallbacks.slice(0, 3)) {
      if (verifiedBooks.length >= 10) break;
      try {
        const res = await searchGoogleBooks({
          query: fallbackQuery,
          orderBy: "relevance",
          printType: "books",
          langRestrict,
          strictQuality: true,
          targetCount: 10,
        });
        appendUniqueBooks(res.books);
      } catch {
        // Continue to next fallback candidate
      }
    }
  }

  return {
    ...vibeResult,
    books: verifiedBooks.slice(0, 18),
  };
}
