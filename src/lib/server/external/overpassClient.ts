// Overpass (OpenStreetMap) client: hospitals, clinics, pharmacies, police and fire stations around a point.
import 'server-only'
import { OVERPASS_TIMEOUT_SECONDS } from '@/lib/constants/limits'
import { OVERPASS_AMENITIES } from '@/lib/domain/nearby/nearbyPlaces'
import { buildServiceUrl } from '@/lib/server/external/externalEndpoints'
import { fetchValidatedJson } from '@/lib/server/external/fetchValidatedJson'
import { overpassResponseSchema, type OverpassElement } from '@/lib/schemas/externalApiSchemas'
import type { Coordinates } from '@/lib/types/bridgeTypes'

/** Builds an Overpass QL query; coordinates are numbers already validated by Zod, so nothing user-typed is interpolated. */
export function buildOverpassQuery(location: Coordinates, radiusMetres: number): string {
  const around = `around:${radiusMetres},${location.latitude},${location.longitude}`
  const filter = `["amenity"~"^(${OVERPASS_AMENITIES})$"]`
  return `[out:json][timeout:${OVERPASS_TIMEOUT_SECONDS}];(node${filter}(${around});way${filter}(${around}););out center tags;`
}

/** Returns raw elements, or null when Overpass fails or answers with an unexpected shape. */
export async function fetchOverpassElements(
  location: Coordinates,
  radiusMetres: number,
): Promise<OverpassElement[] | null> {
  const url = buildServiceUrl('overpass', '/api/interpreter', {})
  const body = new URLSearchParams({ data: buildOverpassQuery(location, radiusMetres) })
  const init = {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  }
  const outcome = await fetchValidatedJson(url, overpassResponseSchema, {
    serviceName: 'overpass',
    init,
  })
  return outcome.kind === 'ok' ? outcome.data.elements : null
}
