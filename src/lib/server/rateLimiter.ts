// Fixed-window, per-client rate limiter held in memory (per server instance, documented in SECURITY.md).
import 'server-only'
import { MAX_TRACKED_RATE_LIMIT_CLIENTS, MILLISECONDS_IN_SECOND } from '@/lib/constants/limits'

interface RateWindow {
  requestCount: number
  windowStartedAt: number
}

interface RateDecision {
  isAllowed: boolean
  retryAfterSeconds: number
}

export interface RateLimiter {
  checkRequest: (clientKey: string, now?: number) => RateDecision
}

interface RateLimiterOptions {
  maxRequests: number
  windowMs: number
}

/** Creates an isolated limiter; each route owns one so limits never leak between endpoints. */
export function createRateLimiter({ maxRequests, windowMs }: RateLimiterOptions): RateLimiter {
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
