// POST /api/packet/verify: checks a clinician QR packet's signature and returns its contents only if untouched.
import 'server-only'
import {
  MAX_SMALL_BODY_BYTES,
  PACKET_REQUESTS_PER_WINDOW,
  RATE_LIMIT_WINDOW_MS,
} from '@/lib/constants/limits'
import { packetVerifyRequestSchema } from '@/lib/schemas/requestSchemas'
import { jsonSuccess } from '@/lib/server/apiResponses'
import { verifyClinicianPacket } from '@/lib/server/handoff/clinicianPacket'
import { createRateLimiter } from '@/lib/server/rateLimiter'
import { secureRoute } from '@/lib/server/secureRoute'

const packetRateLimiter = createRateLimiter({
  routeName: 'packet-verify',
  maxRequests: PACKET_REQUESTS_PER_WINDOW,
  windowMs: RATE_LIMIT_WINDOW_MS,
})

export const POST = secureRoute(
  {
    routeName: 'packet-verify',
    inputSchema: packetVerifyRequestSchema,
    rateLimiter: packetRateLimiter,
    maxBodyBytes: MAX_SMALL_BODY_BYTES,
  },
  ({ packet }, { requestId }) =>
    Promise.resolve(jsonSuccess(verifyClinicianPacket(packet), requestId)),
)
