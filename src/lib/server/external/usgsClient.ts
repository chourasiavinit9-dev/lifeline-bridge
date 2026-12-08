// USGS client: M2.5+ earthquakes from the last day within a radius of a coordinate.
import 'server-only'
import type { NearbyEarthquake } from '@/lib/domain/civic/hazardEvidence'
import { getDistanceKm } from '@/lib/domain/geo/distance'
import { buildServiceUrl } from '@/lib/server/external/externalEndpoints'
import { fetchValidatedJson } from '@/lib/server/external/fetchValidatedJson'
import { usgsFeedSchema } from '@/lib/schemas/externalApiSchemas'
import type { Coordinates } from '@/lib/types/bridgeTypes'

/** Returns nearby earthquakes, or null when the USGS feed cannot be read. */
export async function getNearbyEarthquakes(
  location: Coordinates,
  radiusKm: number,
): Promise<NearbyEarthquake[] | null> {
  const url = buildServiceUrl('usgs', '/earthquakes/feed/v1.0/summary/2.5_day.geojson', {})
  const outcome = await fetchValidatedJson(url, usgsFeedSchema, { serviceName: 'usgs' })
  if (outcome.kind === 'failed') return null
  return outcome.data.features.flatMap((feature) => {
    const [longitude, latitude] = feature.geometry.coordinates
    const distanceKm = getDistanceKm(location, { latitude, longitude })
    const magnitude = feature.properties.mag
    if (magnitude === null || distanceKm > radiusKm) return []
    return [{ magnitude, distanceKm, place: feature.properties.place ?? 'unknown location' }]
  })
}
