// Fixed-window, per-client rate limiter held in memory; the fallback when no shared Redis store is configured.
import 'server-only'
import { MAX_TRACKED_RATE_LIMIT_CLIENTS, MILLISECONDS_IN_SECOND } from '@/lib/constants/limits'

interface RateWindow {
  requestCount: number
  windowStartedAt: number
}

export interface RateDecision {
  isAllowed: boolean
  retryAfterSeconds: number
}

interface MemoryRateLimiter {
  checkRequest: (clientKey: string, now?: number) => RateDecision
}

export interface RateLimitPolicy {
  maxRequests: number
  windowMs: number
}

/** Creates an isolated in-memory limiter; counts live only in this server instance. */
export function createMemoryRateLimiter({
  maxRequests,
  windowMs,
}: RateLimitPolicy): MemoryRateLimiter {
  const windows = new Map<string, RateWindow>()

  function forgetExpiredWindows(now: number): void {
    for (const [clientKey, window] of windows) {
      if (now - window.windowStartedAt >= windowMs) windows.delete(clientKey)
    }
  }

  function checkRequest(clientKey: string, now = Date.now()): RateDecision {
    if (windows.size >= MAX_TRACKED_RATE_LIMIT_CLIENTS) forgetExpiredWindows(now)
    const current = windows.get(clientKey)
    if (!current || now - current.windowStartedAt >= windowMs) {
      windows.set(clientKey, { requestCount: 1, windowStartedAt: now })
      return { isAllowed: true, retryAfterSeconds: 0 }
    }
    current.requestCount += 1
    const isAllowed = current.requestCount <= maxRequests
    const remainingMs = windowMs - (now - current.windowStartedAt)
    return { isAllowed, retryAfterSeconds: Math.ceil(remainingMs / MILLISECONDS_IN_SECOND) }
  }

  return { checkRequest }
}
