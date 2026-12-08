// General guidance for reported symptoms and conditions (not a diagnosis), with warning signs that mean "call 108".
import { ACTION_URGENCY } from '@/lib/constants/actionUrgency'
import { pickText } from '@/lib/i18n/localizedText'
import type { ExtractedFacts, Language, VerificationOutcome } from '@/lib/types/bridgeTypes'

const GUIDANCE_SOURCE = 'Curated general health guidance'

const SEE_DOCTOR_TEXT = {
  en: 'See a doctor today about: {items}. Call 108 at once if breathing trouble, chest pain or confusion appear.',
  hi: 'आज ही डॉक्टर को दिखाएं: {items}। सांस की तकलीफ़, सीने में दर्द या भ्रम हो तो तुरंत 108 पर कॉल करें।',
}
const LEDGER_TEXT = {
  en: 'Symptoms and conditions noted: {count} (general guidance, not a diagnosis)',
  hi: 'नोट किए गए लक्षण और स्थितियां: {count} (सामान्य मार्गदर्शन, निदान नहीं)',
}

/** Adds one "see a doctor" action listing what was reported; returns nothing when no symptoms or conditions. */
export function buildSymptomGuidance(
  facts: ExtractedFacts,
  language: Language,
): VerificationOutcome {
  const reported = [...facts.symptoms, ...facts.conditions]
  if (reported.length === 0) return { evidence: [], actions: [], ledger: [] }
  const text = pickText(SEE_DOCTOR_TEXT, language, { items: reported.join(', ') })
  const label = pickText(LEDGER_TEXT, language, { count: reported.length })
  return {
    evidence: [],
    actions: [
      { id: 'see-doctor', kind: 'check', text, evidenceIds: [], urgency: ACTION_URGENCY.guidance },
    ],
    ledger: [{ stage: 'verification', label, outcome: 'pass', source: GUIDANCE_SOURCE }],
  }
}
