// Shared fixed-window rate limit in Upstash Redis (REST), so limits hold across serverless instances when configured.
import 'server-only'
import { z } from 'zod'
import { MILLISECONDS_IN_SECOND, REDIS_TIMEOUT_MS } from '@/lib/constants/limits'
import { describeError, logger } from '@/lib/server/logger'
import { readServerEnv } from '@/lib/server/serverEnv'
import type { RateDecision, RateLimitPolicy } from '@/lib/server/memoryRateLimiter'

interface RedisConfig {
  restUrl: string
  token: string
}

/** INCR, set the window expiry only on first use (NX), then read the remaining time. */
const pipelineReplySchema = z.tuple([
  z.object({ result: z.number().int() }),
  z.object({ result: z.number().int() }),
  z.object({ result: z.number().int() }),
])

/** Both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be set, otherwise memory limits apply. */
export function readRedisConfig(): RedisConfig | null {
  const { UPSTASH_REDIS_REST_URL: restUrl, UPSTASH_REDIS_REST_TOKEN: token } = readServerEnv()
  return restUrl && token ? { restUrl, token } : null
}

async function runPipeline(config: RedisConfig, key: string, windowMs: number): Promise<unknown> {
  const commands = [
    ['INCR', key],
    ['PEXPIRE', key, String(windowMs), 'NX'],
    ['PTTL', key],
  ]
  const response = await fetch(`${config.restUrl}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`redis HTTP ${response.status}`)
  return response.json()
}

/** Returns the shared decision, or null when Redis is unreachable so the caller can fall back to memory. */
export async function checkRedisRate(
  config: RedisConfig,
  key: string,
  policy: RateLimitPolicy,
): Promise<RateDecision | null> {
  try {
    const parsed = pipelineReplySchema.safeParse(await runPipeline(config, key, policy.windowMs))
    if (!parsed.success) throw new Error('unexpected redis reply')
    const [count, , remaining] = parsed.data
    const isAllowed = count.result <= policy.maxRequests
    const remainingMs = Math.max(remaining.result, 0)
    return {
      isAllowed,
      retryAfterSeconds: isAllowed ? 0 : Math.ceil(remainingMs / MILLISECONDS_IN_SECOND),
    }
  } catch (error) {
    logger.warn('redis_rate_limit_failed', { error: describeError(error) })
    return null
  }
}
