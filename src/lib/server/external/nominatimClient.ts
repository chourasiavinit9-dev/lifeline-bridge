// Nominatim (OpenStreetMap) client: nearby fallback when every Overpass mirror fails. It follows the usage policy
// (https://operations.osmfoundation.org/policies/nominatim/): identified, at most 1 request/s, cached 24 h.
import 'server-only'
import { NEARBY_CACHE_MAX_ENTRIES, NEARBY_LAST_GOOD_TTL_MS } from '@/lib/constants/limits'
import { buildBoundingBox } from '@/lib/domain/geo/distance'
import {
  nominatimSearchSchema,
  type NominatimPlace,
  type OverpassElement,
} from '@/lib/schemas/externalApiSchemas'
import { buildServiceUrl } from '@/lib/server/external/externalEndpoints'
import { fetchValidatedJson } from '@/lib/server/external/fetchValidatedJson'
import { LruCache } from '@/lib/server/lruCache'
import { createRequestPacer } from '@/lib/server/pacing'
import { readServerEnv } from '@/lib/server/serverEnv'
import type { Coordinates } from '@/lib/types/bridgeTypes'

/** Only the three kinds of help a person needs first, so one lookup stays at three small requests. */
const SEARCHED_AMENITIES = ['hospital', 'pharmacy', 'police'] as const
const USER_AGENT = 'LifeLineBridge/1.0 (+https://github.com/chourasiavinit9-dev/lifeline-bridge)'
const RESULTS_PER_AMENITY = 20
/** A little over one second, so clock jitter never breaks the 1 request/s limit. */
const MIN_REQUEST_GAP_MS = 1100
const MAX_QUEUE_WAIT_MS = 5000
/** About 110 m: enough for a search box, and the exact position is never sent. */
const CELL_DECIMALS = 3

const takeTurn = createRequestPacer({
  minIntervalMs: MIN_REQUEST_GAP_MS,
  maxWaitMs: MAX_QUEUE_WAIT_MS,
})
const answeredAreas = new LruCache<OverpassElement[]>({
  maxEntries: NEARBY_CACHE_MAX_ENTRIES,
  ttlMs: NEARBY_LAST_GOOD_TTL_MS,
})

function buildSearchUrl(amenity: string, center: Coordinates, radiusKm: number): URL {
  const { west, south, east, north } = buildBoundingBox(center, radiusKm)
  return buildServiceUrl('nominatim', '/search', {
    format: 'jsonv2',
    q: `[${amenity}]`,
    viewbox: [west, south, east, north].join(','),
    bounded: 1,
    limit: RESULTS_PER_AMENITY,
    extratags: 1,
  })
}

function toElement(place: NominatimPlace): OverpassElement {
  const { osm_type: type, osm_id: id, lat, lon, name, extratags } = place
  const tags = { ...extratags, amenity: place.type, ...(name && { name }) }
  return { type, id, lat, lon, tags }
}

async function searchAmenity(url: URL): Promise<OverpassElement[] | null> {
  if (!(await takeTurn())) return null
  const init = { headers: { 'User-Agent': USER_AGENT } }
  const options = { serviceName: 'nominatim', init }
  const outcome = await fetchValidatedJson(url, nominatimSearchSchema, options)
  return outcome.kind === 'ok' ? outcome.data.map(toElement) : null
}

/** Stops at the first refused or failed request, so a struggling server is never hammered. */
async function searchArea(center: Coordinates, radiusKm: number, cacheKey: string) {
  const found: OverpassElement[] = []
  for (const amenity of SEARCHED_AMENITIES) {
    const places = await searchAmenity(buildSearchUrl(amenity, center, radiusKm))
    if (!places) return found
    found.push(...places)
  }
  answeredAreas.set(cacheKey, found)
  return found
}

/** Places around the point, or null when switched off, unreachable or nothing is listed there. */
export async function fetchNominatimElements(
  location: Coordinates,
  radiusKm: number,
): Promise<OverpassElement[] | null> {
  if (readServerEnv().NOMINATIM_DISABLED) return null
  const center = {
    latitude: Number(location.latitude.toFixed(CELL_DECIMALS)),
    longitude: Number(location.longitude.toFixed(CELL_DECIMALS)),
  }
  const cacheKey = `${center.latitude},${center.longitude},${radiusKm}`
  const found = answeredAreas.get(cacheKey) ?? (await searchArea(center, radiusKm, cacheKey))
  return found.length > 0 ? found : null
}
