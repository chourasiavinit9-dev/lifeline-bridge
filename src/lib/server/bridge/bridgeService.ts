// Runs one bridge request top to bottom: emergency rules, extraction, domain verification, plan.
import 'server-only'
import { detectEmergencies } from '@/lib/domain/emergency/emergencyRules'
import { extractFactsWithRules } from '@/lib/domain/extraction/ruleBasedExtractor'
import { buildPlan } from '@/lib/domain/plan/planBuilder'
import { pickText } from '@/lib/i18n/localizedText'
import type { BridgeRequest } from '@/lib/schemas/requestSchemas'
import { runVerification } from '@/lib/server/verification/domainAdapters'
import type { BridgePlan, Language, LedgerEntry } from '@/lib/types/bridgeTypes'

const RULES_EXTRACTION_TEXT = {
  en: 'AI unavailable: facts found with curated keyword rules only',
  hi: 'एआई उपलब्ध नहीं: तथ्य केवल क्यूरेटेड कीवर्ड नियमों से मिले',
}

function buildRulesExtractionLedger(language: Language): LedgerEntry[] {
  const label = pickText(RULES_EXTRACTION_TEXT, language)
  return [{ stage: 'extraction', label, outcome: 'warning', source: 'LifeLine keyword rules' }]
}

/** Produces a plan for the request; the emergency rules run on the raw text before anything else. */
export async function runBridge(request: BridgeRequest): Promise<BridgePlan> {
  const { language, location } = request
  const sourceText = request.text.trim()
  const emergencies = detectEmergencies(sourceText, language)
  const facts = extractFactsWithRules(sourceText)
  const verification = await runVerification(facts, { language, ...(location ? { location } : {}) })
  return buildPlan({
    language,
    sourceText,
    facts,
    emergencies,
    domains: verification.domains,
    verification: verification.outcome,
    extraction: { mode: 'rules', confidence: 0, ledger: buildRulesExtractionLedger(language) },
    isInjectionSuspected: false,
    isFromCache: false,
  })
}
