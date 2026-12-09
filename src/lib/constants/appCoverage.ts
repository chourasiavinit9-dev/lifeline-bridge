// What the app covers, counted from the real configuration for the "What is this?" card.
import { DOMAIN_KINDS } from '@/lib/constants/domainVocabulary'

const INPUT_TYPES = ['text', 'voice', 'photo', 'location'] as const

/** External sources the pipeline actually calls (see SECURITY.md for the outbound host list). */
const LIVE_SOURCES = [
  'Google Gemini',
  'Open-Meteo',
  'USGS',
  'Google Fact Check Tools',
  'OpenStreetMap (Overpass and Nominatim)',
] as const

export const COVERAGE_COUNTS = {
  domains: DOMAIN_KINDS.length,
  inputs: INPUT_TYPES.length,
  sources: LIVE_SOURCES.length,
}
