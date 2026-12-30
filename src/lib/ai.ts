// ── Shared Gemini AI utility ──────────────────────────────────────────────────
//
// Single source of truth for all Gemini API calls across the app.
// Handles: model fallback, 503/429 retry-backoff, secure header auth, and
// markdown fence stripping so callers always receive clean text.
// Also the shared AI request budget: per-request timeouts, a total deadline,
// rate limiting, key decryption and AI-output validation. Server-only.

import { NextResponse } from "next/server"
import Anthropic from "@anthropic-ai/sdk"
import { decryptSecret } from "@/lib/secrets"
import { takeRateLimit, AI_RATE_LIMIT } from "@/lib/rateLimit"
import { validateFoodItem, ValidationError, type ValidFoodItem } from "@/lib/validate"

// Primary + fallbacks (verified against Google's model docs, Dec 2026):
// gemini-3.8-flash is the current Flash; gemini-3.6-flash is its predecessor
// (gemini-3.5-flash is deprecated and auto-routed to 3.6); 3.5-flash-lite is
// the stable lite fallback. The 2.5 models 404 for non-legacy users.
export const GEMINI_MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"]

/** Every model was busy/unavailable — a temporary condition, not a bad request. */
export class AIUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "AIUnavailableError"
  }
}

/** The provider rejected the API key (401/403) — retrying won't help. */
export class AIKeyError extends Error {
  readonly provider: string
  constructor(provider: string, message?: string) {
    super(message ?? `${provider} API key is invalid or does not have access`)
    this.name = "AIKeyError"
    this.provider = provider
  }
}

const KEY_PROVIDER_LABELS: Record<string, string> = { anthropic: "Anthropic", openai: "OpenAI", gemini: "Gemini" }

/** Hebrew user-facing message for an AIKeyError. */
export function aiKeyErrorMessage(err: AIKeyError): string {
  return `מפתח ${KEY_PROVIDER_LABELS[err.provider] ?? err.provider} API לא תקין — בדוק את המפתח בדף ההגדרות`
}

/**
 * Maps the shared AI errors to responses: AIKeyError → 400 (Hebrew key
 * message), AIUnavailableError → 503. Null for anything else.
 */
export function aiErrorResponse(err: unknown): NextResponse | null {
  if (err instanceof AIKeyError) return NextResponse.json({ error: aiKeyErrorMessage(err) }, { status: 400 })
  if (err instanceof AIUnavailableError) return NextResponse.json({ error: AI_UNAVAILABLE_MESSAGE }, { status: 503 })
  return null
}

export const AI_UNAVAILABLE_MESSAGE =
  "שירות ה-AI עמוס כרגע — נסה שוב בעוד דקה, או רשום עם \"הוספה מהירה\" (+) לפי שם ומאקרו."
const MAX_RETRIES     = 3
const RETRY_DELAY_MS  = 1500

// Each upstream HTTP call is aborted after this long…
export const AI_REQUEST_TIMEOUT_MS = 25_000
// …and the whole fallback/retry chain must finish within this deadline, so
// 3 models × 3 retries can never run unbounded.
export const AI_TOTAL_DEADLINE_MS = 50_000
// Don't start another attempt with less than this left on the clock.
const MIN_ATTEMPT_MS = 3_000

// Request-body caps (checked before JSON parsing — see readJsonBody).
// Vercel rejects request bodies over 4.5 MB before the function runs, so the
// media caps stay under that (images are downscaled client-side first).
export const TEXT_BODY_MAX_BYTES  = 20 * 1024
export const IMAGE_BODY_MAX_BYTES = 4 * 1024 * 1024
export const AUDIO_BODY_MAX_BYTES = 4 * 1024 * 1024
// Free-text inputs (food descriptions, recipe ingredients) are capped too.
export const MAX_FOOD_TEXT_CHARS = 4000

// ── Types ─────────────────────────────────────────────────────────────────────

export type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } }

export interface GeminiContent {
  role:  "user" | "model"
  parts: GeminiPart[]
}

export interface GeminiCallOptions {
  systemInstruction?: { parts: { text: string }[] }
  generationConfig?: {
    maxOutputTokens?:  number
    temperature?:      number
    responseMimeType?: string  // e.g. "application/json" to enable Gemini native JSON mode
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

export function stripMarkdownFences(raw: string): string {
  return raw.replace(/```(?:json)?\n?/g, "").replace(/```\n?/g, "").trim()
}

// Convenience builder for multimodal inline data parts (images, audio, video, etc.)
export function buildInlineDataPart(data: string, mimeType: string): GeminiPart {
  return { inlineData: { mimeType, data } }
}

/** fetch() that aborts after `timeoutMs` (body read included). */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number = AI_REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { ...init, signal: controller.signal })
    // Buffer the body while the timer is still armed, so a stalled stream
    // can't outlive the timeout either.
    const body = await res.arrayBuffer()
    return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers })
  } finally {
    clearTimeout(timer)
  }
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError")
}

/**
 * Sanitize a raw model response and parse it as JSON.
 *
 * LLMs occasionally produce malformed JSON in these ways:
 *   • Prepend / append explanatory prose outside the `{…}` block
 *   • Embed literal newlines or tabs inside string values (invalid per RFC 8259)
 *   • Leave a trailing comma before `}` or `]`
 *
 * This function handles all three, then delegates to `JSON.parse`.
 * On failure it logs only the response length (never the content — it can
 * echo the user's food text) and re-throws so callers can return a 422.
 */
export function sanitizeAndParseJson<T = unknown>(raw: string): T {
  // 1. Collapse literal newlines / tabs — they are invalid inside JSON strings
  let cleaned = raw
    .replace(/\r?\n|\r/g, " ")
    .replace(/\t/g, " ")
  // 2. Remove trailing commas before } or ] (another common LLM quirk)
  cleaned = cleaned.replace(/,(\s*[}\]])/g, "$1")
  // 3. Extract the outermost {...} block in case the model prepended prose
  const start = cleaned.indexOf("{")
  const end   = cleaned.lastIndexOf("}")
  if (start === -1 || end === -1 || end <= start) {
    console.error(`[sanitizeAndParseJson] No JSON object found (response length ${raw.length})`)
    throw new SyntaxError("No JSON object found in model response")
  }
  const jsonSlice = cleaned.slice(start, end + 1)
  try {
    return JSON.parse(jsonSlice) as T
  } catch (err) {
    console.error(`[sanitizeAndParseJson] JSON.parse failed (slice length ${jsonSlice.length})`)
    throw err
  }
}

// ── Request guards ───────────────────────────────────────────────────────────

/** Shared AI budget. Returns a 429 response when exceeded, else null. */
export function checkAiRateLimit(): NextResponse | null {
  const retryAfter = takeRateLimit("ai", AI_RATE_LIMIT.limit, AI_RATE_LIMIT.windowMs)
  if (retryAfter <= 0) return null
  return NextResponse.json(
    { error: `יותר מדי בקשות AI — נסה שוב בעוד ${Math.max(1, Math.ceil(retryAfter / 60))} דקות` },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  )
}

/** Maps a body-validation error to 413 / 400 (Hebrew); null for anything else. */
export function requestErrorResponse(err: unknown): NextResponse | null {
  if (!(err instanceof ValidationError)) return null
  if (err.message.startsWith("body too large")) {
    return NextResponse.json({ error: "הבקשה גדולה מדי" }, { status: 413 })
  }
  return NextResponse.json({ error: "בקשה לא תקינה" }, { status: 400 })
}

// ── Key resolution ───────────────────────────────────────────────────────────
// Stored user keys are encrypted at rest — always decrypt before use.

/** Gemini key: the user's own key only when their provider is Gemini, else env. */
export function resolveGeminiKey(aiProvider: string | null, storedKey: string | null): string | null {
  const decrypted = aiProvider === "gemini" ? decryptSecret(storedKey) : null
  const userKey = decrypted && (providerForKey(decrypted) ?? "gemini") === "gemini" ? decrypted : null
  return userKey ?? process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? null
}

/** Best-effort provider guess from a key's well-known prefix; null = unknown format. */
export function providerForKey(key: string): "anthropic" | "openai" | "gemini" | null {
  if (key.startsWith("sk-ant-")) return "anthropic"
  if (key.startsWith("AIza"))    return "gemini"
  if (key.startsWith("sk-"))     return "openai"
  return null
}

/**
 * Key for the user's chosen provider: user-saved key first, then that
 * provider's env var. Never falls back to a different provider. A saved key
 * whose prefix clearly belongs to another provider (e.g. an OpenAI key left
 * over after switching to Anthropic) is ignored in favour of the env key.
 */
export function resolveProviderKey(provider: string, storedKey: string | null): string | null {
  const userKey = decryptSecret(storedKey)
  if (userKey) {
    const keyProvider = providerForKey(userKey)
    if (keyProvider === null || keyProvider === provider) return userKey
    console.warn(`[resolveProviderKey] saved key looks like ${keyProvider}, provider is ${provider} — using env key`)
  }
  switch (provider) {
    case "anthropic": return process.env.ANTHROPIC_API_KEY ?? null
    case "openai":    return process.env.OPENAI_API_KEY ?? null
    case "gemini":    return process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? null
    default:          return null
  }
}

// ── AI output validation ─────────────────────────────────────────────────────

export const MAX_AI_ITEMS = 40

/** Validates a model-produced items array; throws ValidationError on any bad item. */
export function validateAiItems(raw: unknown): ValidFoodItem[] {
  if (!Array.isArray(raw)) throw new ValidationError("items: expected an array")
  if (raw.length > MAX_AI_ITEMS) throw new ValidationError(`items: more than ${MAX_AI_ITEMS} entries`)
  return raw.map((item, i) => validateFoodItem(item, i))
}

/** Rounds a validated item's numbers to 0.1 (sub-nutrients keep null = unknown). */
export function roundFoodItem(item: ValidFoodItem): ValidFoodItem {
  const r = (v: number) => Math.round(v * 10) / 10
  const rn = (v: number | null) => (v === null ? null : r(v))
  return {
    ...item,
    quantity: r(item.quantity),
    calories: r(item.calories),
    protein: r(item.protein),
    carbs: r(item.carbs),
    fat: r(item.fat),
    fiber: rn(item.fiber),
    sugar: rn(item.sugar),
    saturatedFat: rn(item.saturatedFat),
  }
}

// ── Low-protein meal check (shared by text + voice logging insights) ────────
// A main meal is "low in protein" below an absolute amount, not a ratio of
// its calories: ~20 g, or 0.25 g/kg bodyweight when weight is known. Snacks
// are exempt.
export const LOW_PROTEIN_MEAL_FLOOR_G = 20
export const LOW_PROTEIN_MEAL_G_PER_KG = 0.25

export function lowProteinMealThresholdG(weightKg: number | null | undefined): number {
  return weightKg && weightKg > 0
    ? Math.round(weightKg * LOW_PROTEIN_MEAL_G_PER_KG)
    : LOW_PROTEIN_MEAL_FLOOR_G
}

// ── Core caller ───────────────────────────────────────────────────────────────

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string; thought?: boolean }> }
    finishReason?: string
  }>
  promptFeedback?: { blockReason?: string }
}

/**
 * Call the Gemini REST API with automatic model fallback and retry-backoff.
 *
 * - API key is passed via the `x-goog-api-key` header (never in the URL).
 * - Every attempt is aborted after AI_REQUEST_TIMEOUT_MS, and the whole
 *   chain gives up after AI_TOTAL_DEADLINE_MS.
 * - 503 / 429 responses are retried up to MAX_RETRIES times per model before
 *   falling through to the next model in the chain; timeouts fall through.
 * - 401 / 403 throw immediately (bad key — no point retrying or falling back).
 * - Markdown fences are stripped from the returned text so callers get raw JSON.
 */
export async function callGemini(
  apiKey:   string,
  contents: GeminiContent[],
  options:  GeminiCallOptions = {},
): Promise<string> {
  const payload = {
    ...(options.systemInstruction && { systemInstruction: options.systemInstruction }),
    contents,
    generationConfig: {
      maxOutputTokens:  options.generationConfig?.maxOutputTokens  ?? 8192,
      temperature:      options.generationConfig?.temperature      ?? 0.1,
      ...(options.generationConfig?.responseMimeType && {
        responseMimeType: options.generationConfig.responseMimeType,
      }),
    },
  }
  const body = JSON.stringify(payload)

  const deadline = Date.now() + AI_TOTAL_DEADLINE_MS
  let lastError = ""

  modelLoop:
  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      const timeLeft = deadline - Date.now()
      if (timeLeft < MIN_ATTEMPT_MS) {
        lastError = `${lastError ? `${lastError}; ` : ""}total deadline exceeded`
        break modelLoop
      }

      let res: Response
      try {
        res = await fetchWithTimeout(url, {
          method:  "POST",
          headers: {
            "Content-Type":    "application/json",
            "x-goog-api-key":  apiKey,
          },
          body,
        }, Math.min(AI_REQUEST_TIMEOUT_MS, timeLeft))
      } catch (err) {
        const reason = isAbortError(err) ? "timeout" : "network error"
        console.warn(`[callGemini] ${model} attempt ${attempt} → ${reason}`)
        lastError = `${model} ${reason}`
        break // next model
      }

      if (res.ok) {
        const data = await res.json().catch(() => null) as GeminiResponse | null
        const candidate = data?.candidates?.[0]
        // Thinking models can return several parts (thought parts excluded).
        const text = (candidate?.content?.parts ?? [])
          .filter((p) => !p.thought && typeof p.text === "string")
          .map((p) => p.text)
          .join("")
          .trim()
        const blockReason = data?.promptFeedback?.blockReason
        const finishReason = candidate?.finishReason
        // Empty, blocked or truncated (MAX_TOKENS, SAFETY, …) output is not a
        // success — record it and try the next model.
        if (blockReason || !text || (finishReason && finishReason !== "STOP")) {
          const reason = blockReason ? `blocked (${blockReason})` : !text ? `empty (${finishReason ?? "no candidate"})` : `finishReason ${finishReason}`
          console.warn(`[callGemini] ${model} attempt ${attempt} → ${reason}`)
          lastError = `${model} ${reason}`
          break // next model
        }
        console.log(`[callGemini] ${model} succeeded on attempt ${attempt} (response length ${text.length})`)
        return stripMarkdownFences(text)
      }

      if (res.status === 401 || res.status === 403) {
        throw new AIKeyError("gemini", "Gemini API key is invalid or does not have access")
      }

      if ((res.status === 503 || res.status === 429) && attempt < MAX_RETRIES
          && deadline - Date.now() > RETRY_DELAY_MS + MIN_ATTEMPT_MS) {
        console.warn(`[callGemini] ${model} attempt ${attempt} → ${res.status}, retrying in ${RETRY_DELAY_MS}ms`)
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS))
        continue
      }

      // Status only — the error body can echo request content.
      console.error(`[callGemini] ${model} HTTP ${res.status}`)
      lastError = `${model} ${res.status}`
      break
    }
  }

  throw new AIUnavailableError(`All Gemini models failed. Last: ${lastError}`)
}

// ── Anthropic / OpenAI callers (shared by text logging + meal suggestions) ───
// Both map failures onto the shared error types:
//   401/403                                  → AIKeyError
//   429 / 5xx / 529 overloaded / timeout / network → AIUnavailableError
// Anything else (400s from a malformed request) propagates as a plain Error.

export interface TextCallOptions {
  apiKey:       string
  system:       string
  user:         string
  maxTokens?:   number
  temperature?: number
  /** OpenAI only: enable native JSON-object mode. */
  jsonMode?:    boolean
}

export const ANTHROPIC_TEXT_MODEL = "claude-haiku-4-5-20251001"
export const OPENAI_TEXT_MODEL    = "gpt-4o-mini"

export async function callAnthropic(opts: TextCallOptions): Promise<string> {
  // Bounded: one retry at most, each attempt aborted after the shared timeout.
  const client = new Anthropic({ apiKey: opts.apiKey, timeout: AI_REQUEST_TIMEOUT_MS, maxRetries: 1 })
  let message: Anthropic.Message
  try {
    message = await client.messages.create({
      model: ANTHROPIC_TEXT_MODEL,
      max_tokens: opts.maxTokens ?? 8192,
      ...(opts.temperature !== undefined && { temperature: opts.temperature }),
      system: opts.system,
      messages: [{ role: "user", content: opts.user }],
    })
  } catch (err) {
    if (err instanceof Anthropic.APIConnectionError) {
      // Includes APIConnectionTimeoutError.
      console.warn(`[callAnthropic] ${err instanceof Anthropic.APIConnectionTimeoutError ? "timeout" : "connection error"}`)
      throw new AIUnavailableError("Anthropic unreachable")
    }
    if (err instanceof Anthropic.APIError && typeof err.status === "number") {
      const status = err.status
      if (status === 401 || status === 403) throw new AIKeyError("anthropic")
      if (status === 429 || status === 529 || status >= 500) {
        console.warn(`[callAnthropic] HTTP ${status}`)
        throw new AIUnavailableError(`Anthropic ${status}`)
      }
      console.error(`[callAnthropic] HTTP ${status}`)
    }
    throw err
  }
  const text = message.content
    .filter((c): c is Anthropic.TextBlock => c.type === "text")
    .map((c) => c.text)
    .join("")
    .trim()
  if (!text) throw new Error("Unexpected response type from Anthropic")
  if (message.stop_reason === "max_tokens") console.warn("[callAnthropic] response truncated (max_tokens)")
  return text
}

export async function callOpenAI(opts: TextCallOptions): Promise<string> {
  const MAX_ATTEMPTS = 3
  const deadline = Date.now() + AI_TOTAL_DEADLINE_MS
  let lastStatus: number | string = "deadline"
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const timeLeft = deadline - Date.now()
    if (timeLeft < MIN_ATTEMPT_MS) break
    let res: Response
    try {
      res = await fetchWithTimeout("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${opts.apiKey}` },
        body: JSON.stringify({
          model: OPENAI_TEXT_MODEL,
          messages: [
            { role: "system", content: opts.system },
            { role: "user", content: opts.user },
          ],
          max_tokens: opts.maxTokens ?? 8192,
          ...(opts.temperature !== undefined && { temperature: opts.temperature }),
          ...(opts.jsonMode && { response_format: { type: "json_object" } }),
        }),
      }, Math.min(AI_REQUEST_TIMEOUT_MS, timeLeft))
    } catch (err) {
      lastStatus = isAbortError(err) ? "timeout" : "network error"
      console.warn(`[callOpenAI] attempt ${attempt} → ${lastStatus}`)
      break
    }
    if (res.ok) {
      const data = await res.json().catch(() => null) as
        { choices?: Array<{ message?: { content?: string | null } }> } | null
      return (data?.choices?.[0]?.message?.content ?? "").trim()
    }
    if (res.status === 401 || res.status === 403) throw new AIKeyError("openai")
    lastStatus = res.status
    const transient = res.status === 429 || res.status >= 500
    if (!transient) {
      console.error(`[callOpenAI] HTTP ${res.status}`)
      throw new Error(`OpenAI error: ${res.status}`)
    }
    if (attempt < MAX_ATTEMPTS && deadline - Date.now() > RETRY_DELAY_MS + MIN_ATTEMPT_MS) {
      console.warn(`[callOpenAI] attempt ${attempt} → ${res.status}, retrying in ${RETRY_DELAY_MS}ms`)
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS))
      continue
    }
    break
  }
  throw new AIUnavailableError(`OpenAI unavailable: ${lastStatus}`)
}
