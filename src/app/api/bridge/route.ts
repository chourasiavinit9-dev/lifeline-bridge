// POST /api/bridge: turns a messy situation into a verified, ranked plan of life-saving actions.
import 'server-only'
import {
  BRIDGE_REQUESTS_PER_WINDOW,
  MAX_BRIDGE_BODY_BYTES,
  RATE_LIMIT_WINDOW_MS,
} from '@/lib/constants/limits'
import { bridgeRequestSchema } from '@/lib/schemas/requestSchemas'
import { API_ERROR_CODES, HTTP_STATUS } from '@/lib/constants/apiErrors'
import { jsonError, jsonSuccess } from '@/lib/server/apiResponses'
import { runBridge } from '@/lib/server/bridge/bridgeService'
import { createRateLimiter } from '@/lib/server/rateLimiter'
import { secureRoute } from '@/lib/server/secureRoute'

/** Gemini (≤25 s budget) plus live checks can take a while on a busy day. */
export const maxDuration = 60

const bridgeRateLimiter = createRateLimiter({
  routeName: 'bridge',
  maxRequests: BRIDGE_REQUESTS_PER_WINDOW,
  windowMs: RATE_LIMIT_WINDOW_MS,
})

export const POST = secureRoute(
  {
    routeName: 'bridge',
    inputSchema: bridgeRequestSchema,
    rateLimiter: bridgeRateLimiter,
    maxBodyBytes: MAX_BRIDGE_BODY_BYTES,
  },
  async (input, { requestId }) => {
    const outcome = await runBridge(input)
    if (outcome.kind === 'plan') return jsonSuccess(outcome.plan, requestId)
    const status = HTTP_STATUS.badRequest
    return jsonError({ code: API_ERROR_CODES.mediaRejected, status, requestId })
  },
)
