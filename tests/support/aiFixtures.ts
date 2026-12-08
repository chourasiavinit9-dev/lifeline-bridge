// Builders for Gemini extraction results used by AI-layer tests.
import type { AiExtraction } from '@/lib/schemas/aiExtractionSchema'
import { buildFacts } from './fixtures'

export function buildAiExtraction(overrides: Partial<AiExtraction> = {}): AiExtraction {
  return {
    mediaText: '',
    facts: buildFacts({ medicines: ['Warfarin 5 mg'], summary: 'Medicine list' }),
    confidence: 0.9,
    isInjectionAttempt: false,
    ...overrides,
  }
}
