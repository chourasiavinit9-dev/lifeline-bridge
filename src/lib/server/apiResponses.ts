// Builds every JSON response the API sends, so headers and the error shape are identical across routes.
import 'server-only'
import { API_ERROR_MESSAGES, HTTP_STATUS, type ApiErrorCode } from '@/lib/constants/apiErrors'

interface ValidationIssue {
  path: string
  message: string
}

interface ErrorResponseOptions {
  code: ApiErrorCode
  status: number
  requestId: string
  issues?: ValidationIssue[]
  retryAfterSeconds?: number
}

function buildHeaders(requestId: string): Headers {
  return new Headers({ 'Cache-Control': 'no-store', 'X-Request-Id': requestId })
}

/** Sends a success payload with no-store caching and the request id for log correlation. */
export function jsonSuccess(payload: unknown, requestId: string): Response {
  return Response.json(payload, { status: HTTP_STATUS.ok, headers: buildHeaders(requestId) })
}

/** Sends a stable error code and a generic message; never internal error text. */
export function jsonError(options: ErrorResponseOptions): Response {
  const headers = buildHeaders(options.requestId)
  if (options.retryAfterSeconds !== undefined) {
    headers.set('Retry-After', String(options.retryAfterSeconds))
  }
  const body = {
    error: options.code,
    message: API_ERROR_MESSAGES[options.code],
    ...(options.issues ? { issues: options.issues } : {}),
  }
  return Response.json(body, { status: options.status, headers })
}
