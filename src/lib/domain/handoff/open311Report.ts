// Builds a draft Open311 GeoReport v2 service request for civic problems; it is shown to the user, never sent.
import type { BridgePlan, CivicEventKind, Coordinates } from '@/lib/types/bridgeTypes'

const OPEN311_SERVICE_CODES: Record<CivicEventKind, string> = {
  accident: 'road_accident',
  traffic: 'traffic_signal_or_jam',
  flood: 'flooding_waterlogging',
  fire: 'fire_hazard',
  heat: 'heat_relief_request',
  earthquake: 'structural_damage',
  rumour: 'misinformation_report',
  airQuality: 'air_pollution',
}
const MAX_DESCRIPTION_CHARACTERS = 1000

/** Returns the request fields as JSON, or undefined when the plan has no civic event. */
export function buildOpen311Report(plan: BridgePlan, location?: Coordinates): string | undefined {
  const event = plan.facts.civicEvents[0]
  if (!event) return undefined
  const report = {
    service_code: OPEN311_SERVICE_CODES[event],
    description: (plan.facts.summary || plan.sourceText).slice(0, MAX_DESCRIPTION_CHARACTERS),
    ...(location && { lat: location.latitude, long: location.longitude }),
    address_string: plan.facts.places.join(', ') || undefined,
    attribute: { status: plan.status, draft: true },
  }
  return JSON.stringify(report, null, 2)
}
