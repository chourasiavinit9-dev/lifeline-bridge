// One structured Gemini call per request; every failure is classified so the fallback logic can decide what to retry.
import 'server-only'
import { ApiError, GoogleGenAI } from '@google/genai'
import { HTTP_STATUS } from '@/lib/constants/apiErrors'
import { GEMINI_TIMEOUT_MS } from '@/lib/constants/limits'
import {
  aiExtractionJsonSchema,
  aiExtractionSchema,
  type AiExtraction,
} from '@/lib/schemas/aiExtractionSchema'
import { getServiceBaseUrl } from '@/lib/server/external/externalEndpoints'
import {
  buildExtractionParts,
  EXTRACTION_SYSTEM_INSTRUCTION,
  type ExtractionRequest,
} from '@/lib/server/gemini/extractionPrompt'

/** overloaded = 503/429 (worth a retry or another model); fatal = auth, bad request or bad output (never retried). */
export type GeminiCallOutcome =
  | { kind: 'ok'; extraction: AiExtraction }
  | { kind: 'overloaded' }
  | { kind: 'fatal'; reason: 'auth' | 'request' | 'invalidOutput' | 'timeout' | 'network' }

const OVERLOADED_STATUSES = new Set<number>([
  HTTP_STATUS.tooManyRequests,
  HTTP_STATUS.serviceUnavailable,
])
const AUTH_STATUSES = new Set<number>([HTTP_STATUS.unauthorized, HTTP_STATUS.forbidden])

function classifyError(error: unknown): GeminiCallOutcome {
  if (error instanceof ApiError) {
    if (OVERLOADED_STATUSES.has(error.status)) return { kind: 'overloaded' }
    return { kind: 'fatal', reason: AUTH_STATUSES.has(error.status) ? 'auth' : 'request' }
  }
  const isTimeout =
    error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
  return { kind: 'fatal', reason: isTimeout ? 'timeout' : 'network' }
}

function parseExtraction(responseText: string | undefined): GeminiCallOutcome {
  try {
    const parsed = aiExtractionSchema.safeParse(JSON.parse(responseText ?? ''))
    return parsed.success
      ? { kind: 'ok', extraction: parsed.data }
      : { kind: 'fatal', reason: 'invalidOutput' }
  } catch {
    return { kind: 'fatal', reason: 'invalidOutput' }
  }
}

function createGeminiClient(): GoogleGenAI {
  const retryOptions = { attempts: 1 }
  const httpOptions = {
    baseUrl: getServiceBaseUrl('gemini'),
    timeout: GEMINI_TIMEOUT_MS,
    retryOptions,
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions })
}

const GENERATION_CONFIG = {
  systemInstruction: EXTRACTION_SYSTEM_INSTRUCTION,
  responseMimeType: 'application/json',
  responseJsonSchema: aiExtractionJsonSchema,
  temperature: 0,
}

/** Calls one model once (SDK retries disabled) and validates the JSON against the Zod schema. */
export async function callGeminiModel(
  model: string,
  request: ExtractionRequest,
): Promise<GeminiCallOutcome> {
  try {
    const response = await createGeminiClient().models.generateContent({
      model,
      contents: [{ role: 'user', parts: buildExtractionParts(request) }],
      config: { ...GENERATION_CONFIG, abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS) },
    })
    return parseExtraction(response.text)
  } catch (error) {
    return classifyError(error)
  }
}
