// GET /api/health: liveness check that reports whether optional integrations are configured (never their values).
import 'server-only'
import {
  HEALTH_REQUESTS_PER_WINDOW,
  MAX_SMALL_BODY_BYTES,
  RATE_LIMIT_WINDOW_MS,
} from '@/lib/constants/limits'
import { healthQuerySchema } from '@/lib/schemas/requestSchemas'
import { readServerEnv } from '@/lib/server/serverEnv'
import { jsonSuccess } from '@/lib/server/apiResponses'
import { createRateLimiter } from '@/lib/server/rateLimiter'
import { secureRoute } from '@/lib/server/secureRoute'

const healthRateLimiter = createRateLimiter({
  routeName: 'health',
  maxRequests: HEALTH_REQUESTS_PER_WINDOW,
  windowMs: RATE_LIMIT_WINDOW_MS,
})

export const GET = secureRoute(
  {
    routeName: 'health',
    inputSchema: healthQuerySchema,
    rateLimiter: healthRateLimiter,
    maxBodyBytes: MAX_SMALL_BODY_BYTES,
  },
  (_input, { requestId }) =>
    Promise.resolve(
      jsonSuccess(
        {
          status: 'ok',
          isAiConfigured: Boolean(readServerEnv().GEMINI_API_KEY),
          isFactCheckConfigured: Boolean(readServerEnv().FACT_CHECK_API_KEY),
          isTrafficConfigured: Boolean(readServerEnv().TOMTOM_API_KEY),
          time: new Date().toISOString(),
        },
        requestId,
      ),
    ),
)
