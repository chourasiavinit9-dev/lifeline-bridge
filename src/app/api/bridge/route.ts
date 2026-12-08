// POST /api/bridge: turns a messy situation into a verified, ranked plan of life-saving actions.
import 'server-only'
import {
  BRIDGE_REQUESTS_PER_WINDOW,
  MAX_BRIDGE_BODY_BYTES,
  RATE_LIMIT_WINDOW_MS,
} from '@/lib/constants/limits'
import { bridgeRequestSchema } from '@/lib/schemas/requestSchemas'
import { jsonSuccess } from '@/lib/server/apiResponses'
import { runBridge } from '@/lib/server/bridge/bridgeService'
import { createRateLimiter } from '@/lib/server/rateLimiter'
import { secureRoute } from '@/lib/server/secureRoute'

const bridgeRateLimiter = createRateLimiter({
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
  async (input, { requestId }) => jsonSuccess(await runBridge(input), requestId),
)
