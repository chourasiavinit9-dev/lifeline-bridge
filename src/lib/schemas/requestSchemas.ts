// Zod schemas for every API request body or query accepted by this app.
import { z } from 'zod'

/** /api/health takes no parameters; unknown query keys are ignored. */
export const healthQuerySchema = z.object({})
