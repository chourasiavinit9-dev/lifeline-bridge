// Maps fired emergency rules to their curated, cited first-aid guides in the interface language.
import { FIRST_AID_TABLE } from '@/lib/domain/emergency/firstAidTable'
import { pickText } from '@/lib/i18n/localizedText'
import type { EmergencyMatch, FirstAidGuide, Language } from '@/lib/types/bridgeTypes'

/** One guide per fired rule, in rule order; every guide starts with the call-for-help step. */
export function buildFirstAidGuides(
  emergencies: EmergencyMatch[],
  language: Language,
): FirstAidGuide[] {
  return emergencies.map((match) => {
    const entry = FIRST_AID_TABLE[match.ruleId]
    return {
      ruleId: match.ruleId,
      title: match.title,
      steps: entry.steps.map((step) => pickText(step, language)),
      source: entry.source,
      sourceUrl: entry.sourceUrl,
    }
  })
}
