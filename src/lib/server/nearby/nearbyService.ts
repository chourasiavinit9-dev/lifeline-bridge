// Nearby help service: cached Overpass lookup around a point (about 100 m cache cells), failure-tolerant.
import 'server-only'
import {
  MAX_NEARBY_PLACES,
  NEARBY_CACHE_MAX_ENTRIES,
  NEARBY_CACHE_TTL_MS,
  NEARBY_SEARCH_RADIUS_METRES,
} from '@/lib/constants/limits'
import { toNearbyPlaces } from '@/lib/domain/nearby/nearbyPlaces'
import type { NearbyResponse } from '@/lib/schemas/nearbySchemas'
import { fetchOverpassElements } from '@/lib/server/external/overpassClient'
import { LruCache } from '@/lib/server/lruCache'
import type { Coordinates } from '@/lib/types/bridgeTypes'

/** Three decimals is roughly 110 m, close enough to share one Overpass answer. */
const CACHE_CELL_DECIMALS = 3
const nearbyCache = new LruCache<NearbyResponse>({
  maxEntries: NEARBY_CACHE_MAX_ENTRIES,
  ttlMs: NEARBY_CACHE_TTL_MS,
})

function buildCacheKey(location: Coordinates): string {
  return `${location.latitude.toFixed(CACHE_CELL_DECIMALS)},${location.longitude.toFixed(CACHE_CELL_DECIMALS)}`
}

/** Returns places nearest first; on failure returns isUnavailable so the UI can fall back to emergency numbers. */
export async function getNearbyHelp(location: Coordinates): Promise<NearbyResponse> {
  const cacheKey = buildCacheKey(location)
  const cached = nearbyCache.get(cacheKey)
  if (cached) return { ...cached, isFromCache: true }
  const elements = await fetchOverpassElements(location, NEARBY_SEARCH_RADIUS_METRES)
  if (!elements) return { places: [], isUnavailable: true, isFromCache: false }
  const response = {
    places: toNearbyPlaces(elements, location, MAX_NEARBY_PLACES),
    isUnavailable: false,
    isFromCache: false,
  }
  nearbyCache.set(cacheKey, response)
  return response
}
