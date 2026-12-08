// Zod schemas for every API request body or query accepted by this app.
import { z } from 'zod'
import { MAX_AUDIO_BYTES, MAX_IMAGE_BYTES, MAX_TEXT_CHARACTERS } from '@/lib/constants/limits'
import { coordinatesSchema, languageSchema } from '@/lib/schemas/planSchemas'

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/
const BASE64_BYTES_PER_CHARACTER_GROUP = 3
const BASE64_CHARACTERS_PER_GROUP = 4

function maxBase64Length(maxBytes: number): number {
  return Math.ceil(maxBytes / BASE64_BYTES_PER_CHARACTER_GROUP) * BASE64_CHARACTERS_PER_GROUP
}

/** Media arrives as base64; its real type is decided later from magic bytes, never from a client label. */
const mediaUploadSchema = (maxBytes: number) =>
  z.object({ base64: z.string().min(1).max(maxBase64Length(maxBytes)).regex(BASE64_PATTERN) })

/** /api/health takes no parameters; unknown query keys are ignored. */
export const healthQuerySchema = z.object({})

/** /api/bridge: messy text, a photo and/or a voice note in either language, with an optional location. */
export const bridgeRequestSchema = z
  .object({
    text: z.string().max(MAX_TEXT_CHARACTERS).default(''),
    language: languageSchema.default('en'),
    location: coordinatesSchema.optional(),
    image: mediaUploadSchema(MAX_IMAGE_BYTES).optional(),
    audio: mediaUploadSchema(MAX_AUDIO_BYTES).optional(),
  })
  .refine((request) => request.text.trim().length > 0 || request.image || request.audio, {
    message: 'Describe the situation in text, a photo or a voice note.',
    path: ['text'],
  })

export type BridgeRequest = z.infer<typeof bridgeRequestSchema>

const MAX_PACKET_CHARACTERS = 4000

/** /api/packet/verify: the text scanned from a clinician QR code. */
export const packetVerifyRequestSchema = z.object({
  packet: z.string().min(1).max(MAX_PACKET_CHARACTERS),
})
