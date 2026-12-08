// Model fallback: on 503/429 retry the same model once after a backoff, then try the next model in the list.
import 'server-only'
import { GEMINI_RETRY_BACKOFF_MS } from '@/lib/constants/limits'
import type { AiExtraction } from '@/lib/schemas/aiExtractionSchema'
import type { GeminiCallOutcome } from '@/lib/server/gemini/geminiClient'
import { logger } from '@/lib/server/logger'

const DEFAULT_GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-flash-latest']
const ATTEMPTS_PER_MODEL = 2

export type FallbackOutcome =
  | { kind: 'ok'; extraction: AiExtraction; model: string; attempts: number }
  | { kind: 'failed'; reason: 'allOverloaded' | 'fatal'; attempts: number }

interface FallbackOptions {
  models: string[]
  callModel: (model: string) => Promise<GeminiCallOutcome>
  wait?: (milliseconds: number) => Promise<void>
}

const waitFor = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds))

/** Reads the comma-separated GEMINI_MODEL list, falling back to the defaults. */
export function readConfiguredModels(): string[] {
  const configured = (process.env.GEMINI_MODEL ?? '')
    .split(',')
    .map((model) => model.trim())
    .filter(Boolean)
  return configured.length > 0 ? configured : DEFAULT_GEMINI_MODELS
}

/** Validation, auth and timeout failures stop immediately; only overload moves to a retry or the next model. */
export async function runWithModelFallback(options: FallbackOptions): Promise<FallbackOutcome> {
  const wait = options.wait ?? waitFor
  let attempts = 0
  for (const model of options.models) {
    for (let attempt = 1; attempt <= ATTEMPTS_PER_MODEL; attempt += 1) {
      attempts += 1
      const outcome = await options.callModel(model)
      if (outcome.kind === 'ok')
        return { kind: 'ok', extraction: outcome.extraction, model, attempts }
      if (outcome.kind === 'fatal') {
        logger.warn('gemini_fatal', { model, reason: outcome.reason })
        return { kind: 'failed', reason: 'fatal', attempts }
      }
      logger.warn('gemini_overloaded', { model, attempt })
      if (attempt < ATTEMPTS_PER_MODEL) await wait(GEMINI_RETRY_BACKOFF_MS * attempt)
    }
  }
  return { kind: 'failed', reason: 'allOverloaded', attempts }
}
