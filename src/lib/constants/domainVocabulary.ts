// The fixed vocabularies shared by schemas, rules and UI, as plain arrays (no Zod, so the client bundle stays small).

export const DOMAIN_KINDS = ['health', 'civic'] as const

export const CIVIC_EVENT_KINDS = [
  'accident',
  'traffic',
  'flood',
  'fire',
  'heat',
  'earthquake',
  'rumour',
  'airQuality',
] as const
