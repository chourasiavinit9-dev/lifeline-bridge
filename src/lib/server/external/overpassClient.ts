// Overpass (OpenStreetMap) client: hospitals, clinics, pharmacies, police and fire stations around a point.
import 'server-only'
import { OVERPASS_MIRROR_TIMEOUT_MS, OVERPASS_TIMEOUT_SECONDS } from '@/lib/constants/limits'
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

/**
 * Public Overpass instances, asked in two waves of parallel requests (first answer wins). The main instance is
 * often "at capacity", and mirrors sometimes return error pages, so one failing server never decides the outcome.
 */
const OVERPASS_WAVES: readonly (readonly ExternalService[])[] = [
  ['overpass', 'overpassKumi'],
  ['overpassCoffee', 'overpassMailRu', 'overpassRu'],
]

async function queryMirror(service: ExternalService, query: string): Promise<OverpassElement[]> {
  const url = buildServiceUrl(service, '/api/interpreter', {})
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded', Accept: '*/*' }
  const init = { method: 'POST', body: new URLSearchParams({ data: query }), headers }
  const options = { serviceName: service, init, timeoutMs: OVERPASS_MIRROR_TIMEOUT_MS }
  const outcome = await fetchValidatedJson(url, overpassResponseSchema, options)
  if (outcome.kind === 'failed') throw new Error(`${service} failed`)
  return outcome.data.elements
}

/** Returns raw elements from the first mirror that answers, or null when every mirror fails. */
export async function fetchOverpassElements(
  location: Coordinates,
  radiusMetres: number,
): Promise<OverpassElement[] | null> {
  const query = buildOverpassQuery(location, radiusMetres)
  for (const wave of OVERPASS_WAVES) {
    try {
      return await Promise.any(wave.map((service) => queryMirror(service, query)))
    } catch {
      // Every mirror in this wave failed; try the next wave.
    }
  }
  return null
}
