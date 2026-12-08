// One structured Gemini call per request; every failure is classified so the fallback logic can decide what to retry.
import 'server-only'
import { ApiError, GoogleGenAI, ThinkingLevel } from '@google/genai'
import { HTTP_STATUS } from '@/lib/constants/apiErrors'
import { describeError } from '@/lib/server/logger'
import { readServerEnv } from '@/lib/server/serverEnv'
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

/**
 * overloaded = 500/502/503/504 (retry once, then the next model); modelUnavailable = 404 or 429 quota (next model);
 * fatal = auth, bad request, bad output, timeout or network (never retried). `detail` is for server logs only.
 */
export type GeminiCallOutcome =
  | { kind: 'ok'; extraction: AiExtraction }
  | { kind: 'overloaded'; detail: string }
  | { kind: 'modelUnavailable'; detail: string }
  | {
      kind: 'fatal'
      reason: 'auth' | 'request' | 'invalidOutput' | 'timeout' | 'network'
      detail: string
    }

/** Busy or temporarily failing on Google's side: worth one retry, then another model. */
const OVERLOADED_STATUSES = new Set<number>([
  HTTP_STATUS.internalError,
  HTTP_STATUS.badGateway,
  HTTP_STATUS.serviceUnavailable,
  HTTP_STATUS.gatewayTimeout,
])
/** Missing model (404) or used-up quota (429): retrying the same model cannot help, so skip to the next. */
const MODEL_UNAVAILABLE_STATUSES = new Set<number>([
  HTTP_STATUS.notFound,
  HTTP_STATUS.tooManyRequests,
])
const AUTH_STATUSES = new Set<number>([HTTP_STATUS.unauthorized, HTTP_STATUS.forbidden])

function classifyApiError(error: ApiError): GeminiCallOutcome {
  const detail = `HTTP ${error.status}: ${describeError(error)}`
  if (OVERLOADED_STATUSES.has(error.status)) return { kind: 'overloaded', detail }
  if (MODEL_UNAVAILABLE_STATUSES.has(error.status)) return { kind: 'modelUnavailable', detail }
  return { kind: 'fatal', reason: AUTH_STATUSES.has(error.status) ? 'auth' : 'request', detail }
}

function classifyError(error: unknown): GeminiCallOutcome {
  if (error instanceof ApiError) return classifyApiError(error)
  const isTimeout =
    error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
  return { kind: 'fatal', reason: isTimeout ? 'timeout' : 'network', detail: describeError(error) }
}

function parseExtraction(responseText: string | undefined): GeminiCallOutcome {
  try {
    const parsed = aiExtractionSchema.safeParse(JSON.parse(responseText ?? ''))
    if (parsed.success) return { kind: 'ok', extraction: parsed.data }
    return { kind: 'fatal', reason: 'invalidOutput', detail: 'response did not match the schema' }
  } catch {
    return { kind: 'fatal', reason: 'invalidOutput', detail: 'response was not JSON' }
  }
}

function createGeminiClient(): GoogleGenAI {
  const retryOptions = { attempts: 1 }
  const httpOptions = {
    baseUrl: getServiceBaseUrl('gemini'),
    timeout: GEMINI_TIMEOUT_MS,
    retryOptions,
  }
  return new GoogleGenAI({ apiKey: readServerEnv().GEMINI_API_KEY, httpOptions })
}

const GENERATION_CONFIG = {
  systemInstruction: EXTRACTION_SYSTEM_INSTRUCTION,
  responseMimeType: 'application/json',
  responseJsonSchema: aiExtractionJsonSchema,
  temperature: 0,
  /** Extraction needs reading, not reasoning: low thinking keeps answers well inside the deadline. */
  thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
