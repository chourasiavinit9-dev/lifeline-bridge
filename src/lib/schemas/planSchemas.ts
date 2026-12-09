// Zod schemas for the bridge plan returned by /api/bridge; the client re-validates every response with them.
import { z } from 'zod'
import { CIVIC_EVENT_KINDS, DOMAIN_KINDS } from '@/lib/constants/domainVocabulary'

const MAX_LIST_ITEMS = 20
const MAX_SHORT_TEXT = 200
const MAX_LONG_TEXT = 600
const MAX_LATITUDE = 90
const MAX_LONGITUDE = 180

const shortText = z.string().max(MAX_SHORT_TEXT)
const longText = z.string().max(MAX_LONG_TEXT)

export const languageSchema = z.enum(['en', 'hi'])
export const domainKindSchema = z.enum(DOMAIN_KINDS)
export const planStatusSchema = z.enum(['emergency', 'act', 'review', 'degraded'])
export const civicEventKindSchema = z.enum(CIVIC_EVENT_KINDS)
export const emergencyRuleIdSchema = z.enum([
  'chestPain',
  'notBreathing',
  'unconscious',
  'heavyBleeding',
  'strokeSigns',
  'selfHarm',
  'roadAccidentInjury',
  'heatstroke',
  'imminentDanger',
])
const evidenceKindSchema = z.enum([
  'emergencyRule',
  'drugInteraction',
  'duplicateIngredient',
  'medicineCatalog',
  'weather',
  'airQuality',
  'earthquake',
  'factCheck',
  'traffic',
  'curatedGuidance',
])
export const evidenceStatusSchema = z.enum([
  'confirmed',
  'warning',
  'clear',
  'unverified',
  'unavailable',
])
export const actionKindSchema = z.enum(['call', 'do', 'avoid', 'check'])
const ledgerStageSchema = z.enum(['rules', 'extraction', 'verification', 'plan'])

export const coordinatesSchema = z.object({
  latitude: z.number().min(-MAX_LATITUDE).max(MAX_LATITUDE),
  longitude: z.number().min(-MAX_LONGITUDE).max(MAX_LONGITUDE),
})

export const extractedFactsSchema = z.object({
  medicines: z.array(shortText).max(MAX_LIST_ITEMS),
  symptoms: z.array(shortText).max(MAX_LIST_ITEMS),
  conditions: z.array(shortText).max(MAX_LIST_ITEMS),
  civicEvents: z.array(civicEventKindSchema).max(civicEventKindSchema.options.length),
  places: z.array(shortText).max(MAX_LIST_ITEMS),
  claims: z.array(longText).max(MAX_LIST_ITEMS),
  summary: longText,
})

export const emergencyMatchSchema = z.object({
  ruleId: emergencyRuleIdSchema,
  title: shortText,
  firstAction: longText,
  matchedPhrase: shortText,
  emergencyNumber: z.string().regex(/^\d{3}$/),
})

export const evidenceSchema = z.object({
  id: shortText,
  kind: evidenceKindSchema,
  status: evidenceStatusSchema,
  source: shortText,
  sourceUrl: z.url().optional(),
  summary: longText,
})

export const planActionSchema = z.object({
  id: shortText,
  rank: z.number().int().positive(),
  kind: actionKindSchema,
  text: longText,
  evidenceIds: z.array(shortText),
})

export const ledgerEntrySchema = z.object({
  stage: ledgerStageSchema,
  label: longText,
  outcome: z.enum(['pass', 'warning']),
  source: shortText,
})

export const firstAidGuideSchema = z.object({
  ruleId: emergencyRuleIdSchema,
  title: shortText,
  steps: z.array(longText).min(1),
  source: shortText,
  sourceUrl: z.url(),
})

/** Drafts for professionals; nothing here is ever sent automatically. */
export const handoffsSchema = z.object({
  fhirBundleJson: z.string().optional(),
  capAlertXml: z.string().optional(),
  open311Json: z.string().optional(),
  clinicianPacket: z.string().optional(),
})

export const bridgePlanSchema = z.object({
  status: planStatusSchema,
  headline: longText,
  safetyNet: shortText,
  domains: z.array(domainKindSchema),
  facts: extractedFactsSchema,
  emergencies: z.array(emergencyMatchSchema),
  actions: z.array(planActionSchema),
  evidence: z.array(evidenceSchema),
  ledger: z.array(ledgerEntrySchema),
  firstAid: z.array(firstAidGuideSchema),
  handoffs: handoffsSchema,
  sourceText: z.string(),
  aiMode: z.enum(['gemini', 'rules']),
  isFromCache: z.boolean(),
  isInjectionSuspected: z.boolean(),
  createdAt: z.iso.datetime(),
})
