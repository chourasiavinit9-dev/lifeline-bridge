// The two domain adapters (health, civic) behind one interface; runVerification picks the relevant ones.
import 'server-only'
import { buildCivicGuidance } from '@/lib/domain/civic/civicGuidance'
import { verifyMedicines } from '@/lib/domain/health/medicineVerification'
import { buildSymptomGuidance } from '@/lib/domain/health/symptomGuidance'
import { combineOutcomes } from '@/lib/domain/plan/verificationOutcome'
import { verifyCivicHazards } from '@/lib/server/verification/civicHazardChecks'
import type {
  Coordinates,
  DomainKind,
  ExtractedFacts,
  Language,
  VerificationOutcome,
} from '@/lib/types/bridgeTypes'

export interface VerificationContext {
  language: Language
  location?: Coordinates
}

interface DomainAdapter {
  kind: DomainKind
  isRelevant: (facts: ExtractedFacts) => boolean
  verify: (facts: ExtractedFacts, context: VerificationContext) => Promise<VerificationOutcome>
}

const healthAdapter: DomainAdapter = {
  kind: 'health',
  isRelevant: (facts) =>
    facts.medicines.length + facts.symptoms.length + facts.conditions.length > 0,
  verify: (facts, { language }) =>
    Promise.resolve(
      combineOutcomes([
        verifyMedicines(facts.medicines, language),
        buildSymptomGuidance(facts, language),
      ]),
    ),
}

const civicAdapter: DomainAdapter = {
  kind: 'civic',
  isRelevant: (facts) => facts.civicEvents.length > 0,
  verify: async (facts, context) => {
    const hazards = await verifyCivicHazards(facts, context)
    return combineOutcomes([buildCivicGuidance(facts.civicEvents, context.language), hazards])
  },
}

const DOMAIN_ADAPTERS: readonly DomainAdapter[] = [healthAdapter, civicAdapter]

/** Runs every relevant adapter in parallel and reports which domains applied. */
export async function runVerification(
  facts: ExtractedFacts,
  context: VerificationContext,
): Promise<{ domains: DomainKind[]; outcome: VerificationOutcome }> {
  const relevant = DOMAIN_ADAPTERS.filter((adapter) => adapter.isRelevant(facts))
  const outcomes = await Promise.all(relevant.map((adapter) => adapter.verify(facts, context)))
  return { domains: relevant.map((adapter) => adapter.kind), outcome: combineOutcomes(outcomes) }
}
