// The single API route wrapper: rate limit, content type, body cap, JSON parse, Zod validation, error shaping.
import 'server-only'
import type { z } from 'zod'
import { API_ERROR_CODES, HTTP_STATUS, type ApiErrorCode } from '@/lib/constants/apiErrors'
import { jsonError } from '@/lib/server/apiResponses'
import { describeError, logger } from '@/lib/server/logger'
import type { RateLimiter } from '@/lib/server/rateLimiter'
import { getClientKey, readBodyWithLimit } from '@/lib/server/requestBody'

interface RouteContext {
  requestId: string
}

interface SecureRouteOptions<TSchema extends z.ZodType> {
  routeName: string
  inputSchema: TSchema
  rateLimiter: RateLimiter
  maxBodyBytes: number
}

type RouteHandler<TInput> = (input: TInput, context: RouteContext) => Promise<Response>
type RawInputOutcome = { kind: 'ok'; rawInput: unknown } | { kind: 'error'; response: Response }

function failWith(code: ApiErrorCode, status: number, requestId: string): RawInputOutcome {
  return { kind: 'error', response: jsonError({ code, status, requestId }) }
}

async function readRawInput(
  request: Request,
  maxBodyBytes: number,
  requestId: string,
): Promise<RawInputOutcome> {
  if (request.method === 'GET') {
    return { kind: 'ok', rawInput: Object.fromEntries(new URL(request.url).searchParams) }
  }
  const contentType = request.headers.get('content-type') ?? ''
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return failWith(
      API_ERROR_CODES.unsupportedMediaType,
      HTTP_STATUS.unsupportedMediaType,
      requestId,
    )
  }
  return readJsonBody(request, maxBodyBytes, requestId)
}

async function readJsonBody(
  request: Request,
  maxBodyBytes: number,
  requestId: string,
): Promise<RawInputOutcome> {
  const body = await readBodyWithLimit(request, maxBodyBytes)
  if (body.kind === 'tooLarge') {
    return failWith(API_ERROR_CODES.payloadTooLarge, HTTP_STATUS.payloadTooLarge, requestId)
  }
  try {
    return { kind: 'ok', rawInput: JSON.parse(body.text) }
  } catch {
    return failWith(API_ERROR_CODES.invalidJson, HTTP_STATUS.badRequest, requestId)
  }
}

function rejectRateLimited(retryAfterSeconds: number, requestId: string): Response {
  const status = HTTP_STATUS.tooManyRequests
  return jsonError({ code: API_ERROR_CODES.rateLimited, status, requestId, retryAfterSeconds })
}

function rejectInvalidInput(error: z.ZodError, requestId: string): Response {
  const issues = error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }))
  const status = HTTP_STATUS.badRequest
  return jsonError({ code: API_ERROR_CODES.validationFailed, status, requestId, issues })
}

/** Wraps a typed handler so every route gets identical security checks and generic error responses. */
export function secureRoute<TSchema extends z.ZodType>(
  options: SecureRouteOptions<TSchema>,
  handler: RouteHandler<z.infer<TSchema>>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    const requestId = crypto.randomUUID()
    const rate = await options.rateLimiter.checkRequest(getClientKey(request))
    if (!rate.isAllowed) return rejectRateLimited(rate.retryAfterSeconds, requestId)
    const raw = await readRawInput(request, options.maxBodyBytes, requestId)
    if (raw.kind === 'error') return raw.response
    const parsed = options.inputSchema.safeParse(raw.rawInput)
    if (!parsed.success) return rejectInvalidInput(parsed.error, requestId)
    try {
      return await handler(parsed.data, { requestId })
    } catch (error) {
      logger.error('route_failed', {
        route: options.routeName,
        requestId,
        error: describeError(error),
      })
      const status = HTTP_STATUS.internalError
      return jsonError({ code: API_ERROR_CODES.internalError, status, requestId })
    }
  }
}
