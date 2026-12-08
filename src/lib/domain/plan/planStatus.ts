// Decides the plan status (emergency > degraded > review > act) and its bilingual headline.
import { pickText } from '@/lib/i18n/localizedText'
import type { Language, PlanStatus } from '@/lib/types/bridgeTypes'

/** Below this AI self-reported confidence the plan asks for human review. */
export const REVIEW_CONFIDENCE_THRESHOLD = 0.6

export interface StatusSignals {
  emergencyCount: number
  aiMode: 'gemini' | 'rules'
  aiConfidence: number
  isInjectionSuspected: boolean
  /** False when nothing at all was extracted, so there is nothing verified to act on. */
  hasFindings: boolean
}

/** Emergency rules always win; an empty extraction is never presented as a verified plan. */
export function decidePlanStatus(signals: StatusSignals): PlanStatus {
  if (signals.emergencyCount > 0) return 'emergency'
  if (signals.aiMode === 'rules') return 'degraded'
  const isUncertain = signals.aiConfidence < REVIEW_CONFIDENCE_THRESHOLD || !signals.hasFindings
  if (signals.isInjectionSuspected || isUncertain) return 'review'
  return 'act'
}

const HEADLINES: Record<PlanStatus, { en: string; hi: string }> = {
  emergency: { en: 'Emergency: call {number} now', hi: 'आपातकाल: अभी {number} पर कॉल करें' },
  act: { en: 'Verified plan: act on these steps', hi: 'सत्यापित योजना: इन कदमों पर अमल करें' },
  review: {
    en: 'Needs review: check these steps with someone you trust',
    hi: 'समीक्षा ज़रूरी: इन कदमों को किसी भरोसेमंद व्यक्ति से जांचें',
  },
  degraded: {
    en: 'AI unavailable: rules-only plan, needs review',
    hi: 'एआई उपलब्ध नहीं: केवल नियम-आधारित योजना, समीक्षा ज़रूरी',
  },
}

export const SAFETY_NET_TEXT = {
  en: 'If anyone is in danger, call 112.',
  hi: 'अगर किसी की जान को खतरा है, तो 112 पर कॉल करें।',
}

export function buildHeadline(
  status: PlanStatus,
  emergencyNumber: string,
  language: Language,
): string {
  return pickText(HEADLINES[status], language, { number: emergencyNumber })
}
