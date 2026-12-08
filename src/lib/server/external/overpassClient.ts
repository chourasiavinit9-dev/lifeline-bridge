// Overpass (OpenStreetMap) client: hospitals, clinics, pharmacies, police and fire stations around a point.
import 'server-only'
import { OVERPASS_TIMEOUT_SECONDS } from '@/lib/constants/limits'
import { OVERPASS_AMENITIES } from '@/lib/domain/nearby/nearbyPlaces'
import { buildServiceUrl, type ExternalService } from '@/lib/server/external/externalEndpoints'
import { fetchValidatedJson } from '@/lib/server/external/fetchValidatedJson'
import { overpassResponseSchema, type OverpassElement } from '@/lib/schemas/externalApiSchemas'
import type { Coordinates } from '@/lib/types/bridgeTypes'

/** Builds an Overpass QL query; coordinates are numbers already validated by Zod, so nothing user-typed is interpolated. */
export function buildOverpassQuery(location: Coordinates, radiusMetres: number): string {
  const around = `around:${radiusMetres},${location.latitude},${location.longitude}`
  const filter = `["amenity"~"^(${OVERPASS_AMENITIES})$"]`
  return `[out:json][timeout:${OVERPASS_TIMEOUT_SECONDS}];(node${filter}(${around});way${filter}(${around}););out center tags;`
}

/** Public Overpass instances, tried in order: the main one is often "at capacity" (HTTP 502/504). */
const OVERPASS_MIRRORS: readonly ExternalService[] = ['overpass', 'overpassKumi', 'overpassCoffee']

async function queryMirror(
  service: ExternalService,
  query: string,
): Promise<OverpassElement[] | null> {
  const url = buildServiceUrl(service, '/api/interpreter', {})
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded', Accept: '*/*' }
  const init = { method: 'POST', body: new URLSearchParams({ data: query }), headers }
  const outcome = await fetchValidatedJson(url, overpassResponseSchema, {
    serviceName: service,
    init,
  })
  return outcome.kind === 'ok' ? outcome.data.elements : null
}

/** Returns raw elements from the first mirror that answers, or null when every mirror fails. */
export async function fetchOverpassElements(
  location: Coordinates,
  radiusMetres: number,
): Promise<OverpassElement[] | null> {
  const query = buildOverpassQuery(location, radiusMetres)
  for (const service of OVERPASS_MIRRORS) {
    const elements = await queryMirror(service, query)
    if (elements) return elements
  }
  return null
}
