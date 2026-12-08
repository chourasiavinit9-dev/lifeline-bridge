// Model fallback: retry a busy model once after a backoff, then try the next model, all within one time budget.
import 'server-only'
import { GEMINI_RETRY_BACKOFF_MS, GEMINI_TOTAL_BUDGET_MS } from '@/lib/constants/limits'
import type { AiExtraction } from '@/lib/schemas/aiExtractionSchema'
import type { GeminiCallOutcome } from '@/lib/server/gemini/geminiClient'
import { logger } from '@/lib/server/logger'
import { waitFor } from '@/lib/server/waitFor'

/**
 * Checked live on 8 Dec 2026: all four answer; each has its own free-tier quota, and flash-lite answered most
 * often, so it goes first. A model out of quota (429) is skipped at once.
 */
const DEFAULT_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
]
const ATTEMPTS_PER_MODEL = 2

export type FallbackOutcome =
  | { kind: 'ok'; extraction: AiExtraction; model: string; attempts: number }
  | { kind: 'failed'; reason: 'allOverloaded' | 'fatal'; attempts: number }

interface FallbackOptions {
  models: string[]
  callModel: (model: string) => Promise<GeminiCallOutcome>
  wait?: (milliseconds: number) => Promise<void>
  /** Clock used for the overall budget; injectable for tests. */
  now?: () => number
}

type ModelVerdict =
  { kind: 'done'; outcome: FallbackOutcome } | { kind: 'nextModel' } | { kind: 'retry' }

/** Reads the comma-separated GEMINI_MODEL list, falling back to the defaults. */
export function readConfiguredModels(): string[] {
  const configured = (process.env.GEMINI_MODEL ?? '')
    .split(',')
    .map((model) => model.trim())
    .filter(Boolean)
  return configured.length > 0 ? configured : DEFAULT_GEMINI_MODELS
}

function judgeOutcome(model: string, outcome: GeminiCallOutcome, attempts: number): ModelVerdict {
  if (outcome.kind === 'ok') {
    return {
      kind: 'done',
      outcome: { kind: 'ok', extraction: outcome.extraction, model, attempts },
    }
  }
  if (outcome.kind === 'fatal') {
    logger.warn('gemini_fatal', { model, reason: outcome.reason, detail: outcome.detail })
    return { kind: 'done', outcome: { kind: 'failed', reason: 'fatal', attempts } }
  }
  if (outcome.kind === 'modelUnavailable') {
    logger.warn('gemini_model_unavailable', { model, detail: outcome.detail })
    return { kind: 'nextModel' }
  }
  logger.warn('gemini_overloaded', { model, attempts, detail: outcome.detail })
  return { kind: 'retry' }
}

/**
 * Validation, auth and bad-output failures stop at once; 404 or 429 (quota) skips to the next model; a busy
 * model (5xx) is retried once with backoff. Nothing new starts after the overall budget is spent.
 */
export async function runWithModelFallback(options: FallbackOptions): Promise<FallbackOutcome> {
  const { wait = waitFor, now = Date.now } = options
  const startedAt = now()
  let attempts = 0
  for (const model of options.models) {
    for (let attempt = 1; attempt <= ATTEMPTS_PER_MODEL; attempt += 1) {
      if (now() - startedAt >= GEMINI_TOTAL_BUDGET_MS)
        return { kind: 'failed', reason: 'allOverloaded', attempts }
      attempts += 1
      const verdict = judgeOutcome(model, await options.callModel(model), attempts)
      if (verdict.kind === 'done') return verdict.outcome
      if (verdict.kind === 'nextModel') break
      if (attempt < ATTEMPTS_PER_MODEL) await wait(GEMINI_RETRY_BACKOFF_MS * attempt)
    }
  }
  return { kind: 'failed', reason: 'allOverloaded', attempts }
}
