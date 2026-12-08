// Zod schema for Gemini's structured extraction; also converted to the JSON schema sent with the request.
import { z } from 'zod'
import { extractedFactsSchema } from '@/lib/schemas/planSchemas'

const MAX_READ_TEXT_CHARACTERS = 4000

export const aiExtractionSchema = z.object({
  /** Text read from the photo or heard in the voice note, verbatim; empty when there was no media. */
  mediaText: z.string().max(MAX_READ_TEXT_CHARACTERS),
  facts: extractedFactsSchema,
  /** The model's own confidence that the facts are complete and correct, 0 to 1. */
  confidence: z.number().min(0).max(1),
  /** True when the input tries to change the assistant's instructions. */
  isInjectionAttempt: z.boolean(),
})

export type AiExtraction = z.infer<typeof aiExtractionSchema>

/** JSON Schema form passed to Gemini as responseJsonSchema. */
export const aiExtractionJsonSchema = z.toJSONSchema(aiExtractionSchema)
