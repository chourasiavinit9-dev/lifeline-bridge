// Per-route rate limiter: shared Upstash Redis counts when configured, per-instance memory counts otherwise.
import 'server-only'
import {
  createMemoryRateLimiter,
  type RateDecision,
  type RateLimitPolicy,
} from '@/lib/server/memoryRateLimiter'
import { checkRedisRate, readRedisConfig } from '@/lib/server/redisRateLimiter'

export interface RateLimiter {
  checkRequest: (clientKey: string) => Promise<RateDecision>
}

interface RouteRateLimitOptions extends RateLimitPolicy {
  /** Prefixes Redis keys so each route keeps its own counts. */
  routeName: string
}

/** Each route owns one limiter, so limits never leak between endpoints. */
export function createRateLimiter({ routeName, ...policy }: RouteRateLimitOptions): RateLimiter {
  const memoryLimiter = createMemoryRateLimiter(policy)
  return {
    checkRequest: async (clientKey) => {
      const redisConfig = readRedisConfig()
      const shared = redisConfig
        ? await checkRedisRate(redisConfig, `rate:${routeName}:${clientKey}`, policy)
        : null
      return shared ?? memoryLimiter.checkRequest(clientKey)
    },
  }
}
