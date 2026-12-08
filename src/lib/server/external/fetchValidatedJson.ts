// The one outbound HTTP helper: timeout, status check and Zod validation; failures become values, never throws.
import 'server-only'
import type { z } from 'zod'
import { EXTERNAL_FETCH_TIMEOUT_MS } from '@/lib/constants/limits'
import { describeError, logger } from '@/lib/server/logger'

export type FetchOutcome<TData> = { kind: 'ok'; data: TData } | { kind: 'failed' }

interface FetchOptions {
  serviceName: string
  init?: RequestInit
  /** Overrides the default per-request timeout. */
  timeoutMs?: number
}

async function parseResponse<TSchema extends z.ZodType>(
  response: Response,
  schema: TSchema,
  serviceName: string,
): Promise<FetchOutcome<z.infer<TSchema>>> {
  if (!response.ok) {
    logger.warn('external_http_error', { service: serviceName, status: response.status })
    return { kind: 'failed' }
  }
  const parsed = schema.safeParse(await response.json())
  if (!parsed.success) {
    logger.warn('external_schema_mismatch', { service: serviceName })
    return { kind: 'failed' }
  }
  return { kind: 'ok', data: parsed.data }
}

/** Fetches JSON and validates it; logs the reason on failure (never the URL's query, which may hold keys). */
export async function fetchValidatedJson<TSchema extends z.ZodType>(
  url: URL,
  schema: TSchema,
  options: FetchOptions,
): Promise<FetchOutcome<z.infer<TSchema>>> {
  const headers = {
    Accept: 'application/json',
    'User-Agent': 'LifeLineBridge/1.0',
    ...options.init?.headers,
  }
  try {
    const signal = AbortSignal.timeout(options.timeoutMs ?? EXTERNAL_FETCH_TIMEOUT_MS)
    const response = await fetch(url, { ...options.init, signal, headers })
    return await parseResponse(response, schema, options.serviceName)
  } catch (error) {
    logger.warn('external_fetch_failed', {
      service: options.serviceName,
      error: describeError(error),
    })
    return { kind: 'failed' }
  }
}
