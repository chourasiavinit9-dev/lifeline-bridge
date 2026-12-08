// Assembles the final bridge plan: emergency actions first, ranked actions linked to evidence, and the ledger.
import { EMERGENCY_NUMBERS } from '@/lib/constants/emergencyNumbers'
import { ACTION_URGENCY } from '@/lib/constants/actionUrgency'
import { buildFirstAidGuides } from '@/lib/domain/emergency/firstAidGuides'
import { buildHeadline, decidePlanStatus, SAFETY_NET_TEXT } from '@/lib/domain/plan/planStatus'
import { pickText } from '@/lib/i18n/localizedText'
import type {
  BridgePlan,
  DomainKind,
  EmergencyMatch,
  Evidence,
  ExtractedFacts,
  Language,
  LedgerEntry,
  PlanAction,
  PlanStatus,
  ProposedAction,
  VerificationOutcome,
} from '@/lib/types/bridgeTypes'

const EMERGENCY_RULES_SOURCE = 'LifeLine emergency rules'
const RULE_COUNT_TEXT = {
  en: 'Emergency rules checked first: {fired}',
  hi: 'आपातकालीन नियम पहले जांचे गए: {fired}',
}
const NO_RULE_TEXT = { en: 'none fired', hi: 'कोई नियम लागू नहीं' }
const PLAN_TEXT = {
  en: 'Plan built: {status}, {count} ranked actions',
  hi: 'योजना बनी: {status}, {count} क्रमबद्ध कदम',
}

export interface PlanInput {
  language: Language
  sourceText: string
  facts: ExtractedFacts
  emergencies: EmergencyMatch[]
  domains: DomainKind[]
  verification: VerificationOutcome
  extraction: { mode: 'gemini' | 'rules'; confidence: number; ledger: LedgerEntry[] }
  isInjectionSuspected: boolean
  isFromCache: boolean
}

function buildEmergencyOutcome(emergencies: EmergencyMatch[]): {
  evidence: Evidence[]
  actions: ProposedAction[]
} {
  const evidence = emergencies.map((match) => ({
    id: `rule-${match.ruleId}`,
    kind: 'emergencyRule' as const,
    status: 'confirmed' as const,
    source: EMERGENCY_RULES_SOURCE,
    summary: `${match.title} (“${match.matchedPhrase}”)`,
  }))
  const actions = emergencies.map((match) => ({
    id: `emergency-${match.ruleId}`,
    kind: 'call' as const,
    text: match.firstAction,
    evidenceIds: [`rule-${match.ruleId}`],
    urgency: ACTION_URGENCY.emergency,
  }))
  return { evidence, actions }
}

/** Sorts by urgency (stable within a level), drops duplicate ids and assigns ranks from 1. */
export function rankActions(proposed: ProposedAction[]): PlanAction[] {
  const seenIds = new Set<string>()
  const unique = proposed.filter((action) => !seenIds.has(action.id) && seenIds.add(action.id))
  return [...unique]
    .sort((left, right) => left.urgency - right.urgency)
    .map(({ id, kind, text, evidenceIds }, index) => ({
      id,
      kind,
      text,
      evidenceIds,
      rank: index + 1,
    }))
}

function buildRulesLedger(emergencies: EmergencyMatch[], language: Language): LedgerEntry {
  const fired =
    emergencies.length > 0
      ? emergencies.map((match) => match.title).join(', ')
      : pickText(NO_RULE_TEXT, language)
  const label = pickText(RULE_COUNT_TEXT, language, { fired })
  return {
    stage: 'rules',
    label,
    outcome: emergencies.length > 0 ? 'warning' : 'pass',
    source: EMERGENCY_RULES_SOURCE,
  }
}

function buildPlanLedger(status: PlanStatus, actionCount: number, language: Language): LedgerEntry {
  const label = pickText(PLAN_TEXT, language, { status, count: actionCount })
  return {
    stage: 'plan',
    label,
    outcome: status === 'act' ? 'pass' : 'warning',
    source: 'LifeLine plan builder',
  }
}

function decideStatusFor(input: PlanInput): PlanStatus {
  return decidePlanStatus({
    emergencyCount: input.emergencies.length,
    aiMode: input.extraction.mode,
    aiConfidence: input.extraction.confidence,
    isInjectionSuspected: input.isInjectionSuspected,
    hasFindings: hasAnyFact(input.facts),
  })
}

function hasAnyFact(facts: ExtractedFacts): boolean {
  const { medicines, symptoms, conditions, civicEvents, places, claims } = facts
  return [medicines, symptoms, conditions, civicEvents, places, claims].some(
    (list) => list.length > 0,
  )
}

/** First aid, empty handoffs (the server attaches drafts later) and request metadata. */
function buildPlanExtras(input: PlanInput) {
  return {
    firstAid: buildFirstAidGuides(input.emergencies, input.language),
    handoffs: {},
    sourceText: input.sourceText,
    aiMode: input.extraction.mode,
    isFromCache: input.isFromCache,
    isInjectionSuspected: input.isInjectionSuspected,
    createdAt: new Date().toISOString(),
  }
}

/** Builds the complete plan; status comes only from typed signals, never from free text. */
export function buildPlan(input: PlanInput): BridgePlan {
  const { language, emergencies, verification, extraction } = input
  const emergencyOutcome = buildEmergencyOutcome(emergencies)
  const actions = rankActions([...emergencyOutcome.actions, ...verification.actions])
  const status = decideStatusFor(input)
  const emergencyNumber = emergencies[0]?.emergencyNumber ?? EMERGENCY_NUMBERS.allEmergencies
  const rulesLedger = buildRulesLedger(emergencies, language)
  return {
    status,
    headline: buildHeadline(status, emergencyNumber, language),
    safetyNet: pickText(SAFETY_NET_TEXT, language),
    domains: input.domains,
    facts: input.facts,
    emergencies,
    actions,
    evidence: [...emergencyOutcome.evidence, ...verification.evidence],
    ledger: [
      rulesLedger,
      ...extraction.ledger,
      ...verification.ledger,
      buildPlanLedger(status, actions.length, language),
    ],
    ...buildPlanExtras(input),
  }
}
