// POST /api/nearby: hospitals, clinics, pharmacies, police and fire stations near the given coordinates.
import 'server-only'
import {
  MAX_SMALL_BODY_BYTES,
  NEARBY_REQUESTS_PER_WINDOW,
  RATE_LIMIT_WINDOW_MS,
} from '@/lib/constants/limits'
import { nearbyRequestSchema, nearbyResponseSchema } from '@/lib/schemas/nearbySchemas'
import { jsonSuccess } from '@/lib/server/apiResponses'
import { getNearbyHelp } from '@/lib/server/nearby/nearbyService'
import { createRateLimiter } from '@/lib/server/rateLimiter'
import { secureRoute } from '@/lib/server/secureRoute'

const nearbyRateLimiter = createRateLimiter({
  routeName: 'nearby',
  maxRequests: NEARBY_REQUESTS_PER_WINDOW,
  windowMs: RATE_LIMIT_WINDOW_MS,
})

export const POST = secureRoute(
  {
    routeName: 'nearby',
    inputSchema: nearbyRequestSchema,
    rateLimiter: nearbyRateLimiter,
    maxBodyBytes: MAX_SMALL_BODY_BYTES,
  },
  async (location, { requestId }) => {
    const response = nearbyResponseSchema.parse(await getNearbyHelp(location))
    return jsonSuccess(response, requestId)
  },
)
