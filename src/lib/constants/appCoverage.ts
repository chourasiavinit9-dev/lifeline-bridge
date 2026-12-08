// What the app covers, counted from the real configuration for the "What is this?" card.
import { domainKindSchema } from '@/lib/schemas/planSchemas'

const INPUT_TYPES = ['text', 'voice', 'photo', 'location'] as const

/** External sources the pipeline actually calls (see SECURITY.md for the outbound host list). */
const LIVE_SOURCES = [
  'Google Gemini',
  'Open-Meteo',
  'USGS',
  'Google Fact Check Tools',
  'OpenStreetMap Overpass',
] as const

export const COVERAGE_COUNTS = {
  domains: domainKindSchema.options.length,
  inputs: INPUT_TYPES.length,
  sources: LIVE_SOURCES.length,
}
