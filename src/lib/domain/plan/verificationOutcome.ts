// Merges the evidence, actions and ledger entries produced by independent pipeline stages.
import type { VerificationOutcome } from '@/lib/types/bridgeTypes'

/** Concatenates stage outcomes in order; an empty list yields an empty outcome. */
export function combineOutcomes(outcomes: VerificationOutcome[]): VerificationOutcome {
  return {
    evidence: outcomes.flatMap((outcome) => outcome.evidence),
    actions: outcomes.flatMap((outcome) => outcome.actions),
    ledger: outcomes.flatMap((outcome) => outcome.ledger),
  }
}
