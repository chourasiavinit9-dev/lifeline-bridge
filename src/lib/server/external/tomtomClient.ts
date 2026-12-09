// TomTom Traffic Incident Details client: current road incidents around a point (needs TOMTOM_API_KEY).
import 'server-only'
import {
  TRAFFIC_CATEGORY_FILTER,
  type TrafficIncident,
  type TrafficUncheckedReason,
} from '@/lib/domain/civic/trafficEvidence'
import { buildBoundingBox } from '@/lib/domain/geo/distance'
import { tomtomIncidentsSchema } from '@/lib/schemas/externalApiSchemas'
import { buildServiceUrl } from '@/lib/server/external/externalEndpoints'
import { fetchValidatedJson } from '@/lib/server/external/fetchValidatedJson'
import { readServerEnv } from '@/lib/server/serverEnv'
import type { Coordinates } from '@/lib/types/bridgeTypes'

const TRAFFIC_RADIUS_KM = 5
const INCIDENT_FIELDS = '{incidents{properties{iconCategory,magnitudeOfDelay,from,to}}}'

export type TrafficSearchOutcome =
  | { kind: 'incidents'; incidents: TrafficIncident[]; radiusKm: number }
  | { kind: TrafficUncheckedReason }

function buildIncidentsUrl(location: Coordinates, apiKey: string): URL {
  const { west, south, east, north } = buildBoundingBox(location, TRAFFIC_RADIUS_KM)
  return buildServiceUrl('tomtom', '/traffic/services/5/incidentDetails', {
    key: apiKey,
    bbox: [west, south, east, north].join(','),
    fields: INCIDENT_FIELDS,
    categoryFilter: TRAFFIC_CATEGORY_FILTER,
    language: 'en-GB',
    timeValidityFilter: 'present',
  })
}

/** Current incidents (possibly none), or why the search could not run, so the UI can say which. */
export async function searchTrafficIncidents(
  location: Coordinates | undefined,
): Promise<TrafficSearchOutcome> {
  const apiKey = readServerEnv().TOMTOM_API_KEY
  if (!apiKey) return { kind: 'notConfigured' }
  if (!location) return { kind: 'needsLocation' }
  const url = buildIncidentsUrl(location, apiKey)
  const outcome = await fetchValidatedJson(url, tomtomIncidentsSchema, { serviceName: 'tomtom' })
  if (outcome.kind === 'failed') return { kind: 'failed' }
  const incidents = outcome.data.incidents.map(({ properties }) => ({
    category: properties.iconCategory,
    delayMagnitude: properties.magnitudeOfDelay ?? 0,
    ...(properties.from && { from: properties.from }),
    ...(properties.to && { to: properties.to }),
  }))
  return { kind: 'incidents', incidents, radiusKm: TRAFFIC_RADIUS_KM }
}
