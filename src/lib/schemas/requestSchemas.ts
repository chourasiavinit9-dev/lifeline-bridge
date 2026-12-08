// Zod schemas for every API request body or query accepted by this app.
import { z } from 'zod'
import { MAX_TEXT_CHARACTERS } from '@/lib/constants/limits'
import { coordinatesSchema, languageSchema } from '@/lib/schemas/planSchemas'

/** /api/health takes no parameters; unknown query keys are ignored. */
export const healthQuerySchema = z.object({})

/** /api/bridge: a messy description in either language, with an optional shared location. */
export const bridgeRequestSchema = z
  .object({
    text: z.string().max(MAX_TEXT_CHARACTERS).default(''),
    language: languageSchema.default('en'),
    location: coordinatesSchema.optional(),
  })
  .refine((request) => request.text.trim().length > 0, {
    message: 'Describe the situation in text, a photo or a voice note.',
    path: ['text'],
  })

export type BridgeRequest = z.infer<typeof bridgeRequestSchema>
