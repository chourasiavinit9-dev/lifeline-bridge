// Runs the deterministic emergency rules over free text; AI output can add matches but never remove them.
import { EMERGENCY_RULES, type EmergencyRule } from '@/lib/domain/emergency/emergencyRuleTable'
import { pickText } from '@/lib/i18n/localizedText'
import type { EmergencyMatch, Language } from '@/lib/types/bridgeTypes'

const NEGATION_LOOKBEHIND_CHARACTERS = 12
const NEGATION_BEFORE_PHRASE = /\b(?:no|denies|without)\s+(?:\w+\s+)?$/

interface PhraseHit {
  phrase: string
}

function findUnnegatedPhrase(normalizedText: string, patterns: RegExp[]): PhraseHit | null {
  for (const pattern of patterns) {
    const found = pattern.exec(normalizedText)
    if (!found) continue
    const before = normalizedText.slice(
      Math.max(0, found.index - NEGATION_LOOKBEHIND_CHARACTERS),
      found.index,
    )
    if (!NEGATION_BEFORE_PHRASE.test(before)) return { phrase: found[0] }
  }
  return null
}

function matchRule(rule: EmergencyRule, normalizedText: string): string | null {
  const phrases: string[] = []
  for (const group of rule.phraseGroups) {
    const hit = findUnnegatedPhrase(normalizedText, group)
    if (!hit) return null
    phrases.push(hit.phrase)
  }
  return phrases.join(' + ')
}

/** Returns every emergency rule that fires on the text, in table order (most time-critical first). */
export function detectEmergencies(text: string, language: Language): EmergencyMatch[] {
  const normalizedText = text.toLowerCase().replace(/\s+/g, ' ')
  return EMERGENCY_RULES.flatMap((rule) => {
    const matchedPhrase = matchRule(rule, normalizedText)
    if (matchedPhrase === null) return []
    return [
      {
        ruleId: rule.id,
        title: pickText(rule.title, language),
        firstAction: pickText(rule.firstAction, language),
        matchedPhrase,
        emergencyNumber: rule.emergencyNumber,
      },
    ]
  })
}

/** Unions two match lists by rule id, so a later pass (e.g. on AI-transcribed text) can only add rules. */
export function mergeEmergencies(
  existing: EmergencyMatch[],
  additional: EmergencyMatch[],
): EmergencyMatch[] {
  const seenRuleIds = new Set(existing.map((match) => match.ruleId))
  return [...existing, ...additional.filter((match) => !seenRuleIds.has(match.ruleId))]
}
