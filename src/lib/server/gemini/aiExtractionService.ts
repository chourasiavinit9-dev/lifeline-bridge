// Gemini extraction with a content-hash cache and model fallback; reports why it fell back when it did.
import 'server-only'
import { createHash } from 'node:crypto'
import { AI_CACHE_MAX_ENTRIES, AI_CACHE_TTL_MS } from '@/lib/constants/limits'
import type { AiExtraction } from '@/lib/schemas/aiExtractionSchema'
import type { ExtractionRequest } from '@/lib/server/gemini/extractionPrompt'
import { callGeminiModel } from '@/lib/server/gemini/geminiClient'
import { readConfiguredModels, runWithModelFallback } from '@/lib/server/gemini/modelFallback'
import { LruCache } from '@/lib/server/lruCache'
import { readServerEnv } from '@/lib/server/serverEnv'

export type AiExtractionResult =
  | { kind: 'extracted'; extraction: AiExtraction; model: string; isFromCache: boolean }
  | { kind: 'unavailable'; reason: 'notConfigured' | 'allOverloaded' | 'fatal' }

/** Per-instance cache: identical input (text, language and media bytes) reuses one Gemini answer. */
const extractionCache = new LruCache<{ extraction: AiExtraction; model: string }>({
  maxEntries: AI_CACHE_MAX_ENTRIES,
  ttlMs: AI_CACHE_TTL_MS,
})

/** Hashes everything that can change the answer; media is hashed rather than stored in the key. */
export function buildExtractionCacheKey(request: ExtractionRequest): string {
  const hash = createHash('sha256')
  hash.update(JSON.stringify([request.language, request.text]))
  for (const media of [request.image, request.audio])
    hash.update(`|${media?.mimeType ?? ''}|${media?.base64 ?? ''}`)
  return hash.digest('hex')
}

/** Returns a cached or fresh extraction, or the reason AI is unavailable (never throws). */
export async function extractWithGemini(request: ExtractionRequest): Promise<AiExtractionResult> {
  if (!readServerEnv().GEMINI_API_KEY) return { kind: 'unavailable', reason: 'notConfigured' }
  const cacheKey = buildExtractionCacheKey(request)
  const cached = extractionCache.get(cacheKey)
  if (cached) return { kind: 'extracted', ...cached, isFromCache: true }
  const outcome = await runWithModelFallback({
    models: readConfiguredModels(),
    callModel: (model) => callGeminiModel(model, request),
  })
  if (outcome.kind === 'failed') return { kind: 'unavailable', reason: outcome.reason }
  extractionCache.set(cacheKey, { extraction: outcome.extraction, model: outcome.model })
  return {
    kind: 'extracted',
    extraction: outcome.extraction,
    model: outcome.model,
    isFromCache: false,
  }
}
