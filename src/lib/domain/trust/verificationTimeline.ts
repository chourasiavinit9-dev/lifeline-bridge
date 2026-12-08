// "Why should I trust this?": a step-by-step timeline built only from the plan's ledger and evidence.
import type { BridgePlan, Evidence, LedgerEntry } from '@/lib/types/bridgeTypes'

export interface TimelineStep {
  id: string
  stage: LedgerEntry['stage']
  label: string
  outcome: 'pass' | 'warning'
  source: string
  sourceUrl?: string
}

function fromLedger(entry: LedgerEntry, index: number): TimelineStep {
  return {
    id: `ledger-${index}`,
    stage: entry.stage,
    label: entry.label,
    outcome: entry.outcome,
    source: entry.source,
  }
}

function fromEvidence(item: Evidence): TimelineStep {
  const outcome = item.status === 'confirmed' || item.status === 'clear' ? 'pass' : 'warning'
  return {
    id: `evidence-${item.id}`,
    stage: item.kind === 'emergencyRule' ? 'rules' : 'verification',
    label: item.summary,
    outcome,
    source: item.source,
    ...(item.sourceUrl && { sourceUrl: item.sourceUrl }),
  }
}

/**
 * Order: rules, extraction, one step per evidence item (so every source appears), any verification
 * notes that have no evidence of their own, then the plan step.
 */
export function buildVerificationTimeline(plan: BridgePlan): TimelineStep[] {
  const ledgerSteps = plan.ledger.map(fromLedger)
  const evidenceSummaries = new Set(plan.evidence.map((item) => item.summary))
  const byStage = (stage: LedgerEntry['stage']) =>
    ledgerSteps.filter((step) => step.stage === stage)
  const verificationNotes = byStage('verification').filter(
    (step) => !evidenceSummaries.has(step.label),
  )
  return [
    ...byStage('rules'),
    ...byStage('extraction'),
    ...plan.evidence.map(fromEvidence),
    ...verificationNotes,
    ...byStage('plan'),
  ]
}
