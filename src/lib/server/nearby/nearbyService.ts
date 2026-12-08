// Nearby help service: Overpass lookup with a fresh cache and a stale-while-error cache per ~110 m cell.
import 'server-only'
import {
  MAX_NEARBY_PLACES,
  NEARBY_CACHE_MAX_ENTRIES,
  NEARBY_CACHE_TTL_MS,
  NEARBY_LAST_GOOD_TTL_MS,
  NEARBY_SEARCH_RADIUS_METRES,
} from '@/lib/constants/limits'
import { toNearbyPlaces } from '@/lib/domain/nearby/nearbyPlaces'
import type { NearbyPlace, NearbyResponse } from '@/lib/schemas/nearbySchemas'
import { fetchOverpassElements } from '@/lib/server/external/overpassClient'
import { LruCache } from '@/lib/server/lruCache'
import type { Coordinates } from '@/lib/types/bridgeTypes'

/** Three decimals is roughly 110 m, close enough to share one Overpass answer. */
const CACHE_CELL_DECIMALS = 3
const freshCache = new LruCache<NearbyPlace[]>({
  maxEntries: NEARBY_CACHE_MAX_ENTRIES,
  ttlMs: NEARBY_CACHE_TTL_MS,
})
const lastGoodCache = new LruCache<NearbyPlace[]>({
  maxEntries: NEARBY_CACHE_MAX_ENTRIES,
  ttlMs: NEARBY_LAST_GOOD_TTL_MS,
})

function buildCacheKey(location: Coordinates): string {
  return `${location.latitude.toFixed(CACHE_CELL_DECIMALS)},${location.longitude.toFixed(CACHE_CELL_DECIMALS)}`
}

const respond = (
  places: NearbyPlace[],
  flags: Partial<Omit<NearbyResponse, 'places'>> = {},
): NearbyResponse => ({
  places,
  isUnavailable: false,
  isFromCache: false,
  isStale: false,
  ...flags,
})

/**
 * Layers: fresh cache (10 min) → Overpass mirrors → last good answer for this area (24 h, marked stale) →
 * isUnavailable, which makes the UI offer map-search links and emergency numbers instead.
 */
export async function getNearbyHelp(location: Coordinates): Promise<NearbyResponse> {
  const cacheKey = buildCacheKey(location)
  const fresh = freshCache.get(cacheKey)
  if (fresh) return respond(fresh, { isFromCache: true })
  const elements = await fetchOverpassElements(location, NEARBY_SEARCH_RADIUS_METRES)
  if (elements) {
    const places = toNearbyPlaces(elements, location, MAX_NEARBY_PLACES)
    freshCache.set(cacheKey, places)
    lastGoodCache.set(cacheKey, places)
    return respond(places)
  }
  const lastGood = lastGoodCache.get(cacheKey)
  return lastGood
    ? respond(lastGood, { isFromCache: true, isStale: true })
    : respond([], { isUnavailable: true })
}
