// Shared TypeScript types for the bridge pipeline, inferred from the Zod schemas so the two never drift.
import type { z } from 'zod'
import type {
  actionKindSchema,
  bridgePlanSchema,
  civicEventKindSchema,
  coordinatesSchema,
  domainKindSchema,
  emergencyMatchSchema,
  emergencyRuleIdSchema,
  evidenceSchema,
  evidenceStatusSchema,
  extractedFactsSchema,
  firstAidGuideSchema,
  handoffsSchema,
  languageSchema,
  ledgerEntrySchema,
  planActionSchema,
  planStatusSchema,
} from '@/lib/schemas/planSchemas'

export type Language = z.infer<typeof languageSchema>
export type DomainKind = z.infer<typeof domainKindSchema>
export type PlanStatus = z.infer<typeof planStatusSchema>
export type CivicEventKind = z.infer<typeof civicEventKindSchema>
export type EmergencyRuleId = z.infer<typeof emergencyRuleIdSchema>
export type EvidenceStatus = z.infer<typeof evidenceStatusSchema>
export type ActionKind = z.infer<typeof actionKindSchema>
export type Coordinates = z.infer<typeof coordinatesSchema>
export type ExtractedFacts = z.infer<typeof extractedFactsSchema>
export type EmergencyMatch = z.infer<typeof emergencyMatchSchema>
export type Evidence = z.infer<typeof evidenceSchema>
export type PlanAction = z.infer<typeof planActionSchema>
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>
export type FirstAidGuide = z.infer<typeof firstAidGuideSchema>
export type Handoffs = z.infer<typeof handoffsSchema>
export type BridgePlan = z.infer<typeof bridgePlanSchema>

/** Text stored in both interface languages; pick one with pickText(). */
export type LocalizedText = Record<Language, string>

/** An action proposed by a pipeline stage before global ranking assigns its rank. */
export interface ProposedAction {
  id: string
  kind: ActionKind
  text: string
  evidenceIds: string[]
  /** Lower sorts first; see ACTION_URGENCY in src/lib/constants/actionUrgency.ts. */
  urgency: number
}

/** What every verification stage hands back to the plan builder. */
export interface VerificationOutcome {
  evidence: Evidence[]
  actions: ProposedAction[]
  ledger: LedgerEntry[]
}
