// Attaches professional handoff drafts to a plan: FHIR + signed packet for health, CAP + Open311 for civic.
import 'server-only'
import { randomUUID } from 'node:crypto'
import { buildCapAlert } from '@/lib/domain/handoff/capAlert'
import { buildFhirBundle } from '@/lib/domain/handoff/fhirBundle'
import { buildOpen311Report } from '@/lib/domain/handoff/open311Report'
import { buildPacketPayload, signClinicianPacket } from '@/lib/server/handoff/clinicianPacket'
import type { BridgePlan, Coordinates, Handoffs } from '@/lib/types/bridgeTypes'

function buildHealthHandoffs(plan: BridgePlan, issuedAt: string): Handoffs {
  if (!plan.domains.includes('health')) return {}
  const clinicianPacket = signClinicianPacket(buildPacketPayload(plan, issuedAt))
  return {
    fhirBundleJson: buildFhirBundle(plan, { createId: randomUUID, issuedAt }),
    ...(clinicianPacket && { clinicianPacket }),
  }
}

function buildCivicHandoffs(plan: BridgePlan, issuedAt: Date, location?: Coordinates): Handoffs {
  if (!plan.domains.includes('civic')) return {}
  const capAlertXml = buildCapAlert(plan, {
    identifier: randomUUID(),
    issuedAt,
    ...(location && { location }),
  })
  const open311Json = buildOpen311Report(plan, location)
  return { ...(capAlertXml && { capAlertXml }), ...(open311Json && { open311Json }) }
}

/** Returns a copy of the plan with handoff drafts for each domain that applied. */
export function attachHandoffs(
  plan: BridgePlan,
  location?: Coordinates,
  issuedAt = new Date(),
): BridgePlan {
  const handoffs = {
    ...buildHealthHandoffs(plan, issuedAt.toISOString()),
    ...buildCivicHandoffs(plan, issuedAt, location),
  }
  return { ...plan, handoffs }
}
