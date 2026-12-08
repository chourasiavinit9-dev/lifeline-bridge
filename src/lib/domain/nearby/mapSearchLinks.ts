// Real map-search links for when live nearby search fails: OpenStreetMap and Google Maps, centred on the user.
import type { Coordinates } from '@/lib/types/bridgeTypes'

const MAP_SEARCH_TARGETS = ['hospital', 'pharmacy', 'policeStation'] as const

export type MapSearchTarget = (typeof MAP_SEARCH_TARGETS)[number]

export interface MapSearchLink {
  target: MapSearchTarget
  openStreetMapUrl: string
  googleMapsUrl: string
}

const SEARCH_TERMS: Record<MapSearchTarget, string> = {
  hospital: 'hospital',
  pharmacy: 'pharmacy',
  policeStation: 'police station',
}

const MAP_ZOOM = 15
const COORDINATE_DECIMALS = 5

/** No invented data: these only open each map's own search at the user's coordinates. */
export function buildMapSearchLinks(origin: Coordinates): MapSearchLink[] {
  const latitude = origin.latitude.toFixed(COORDINATE_DECIMALS)
  const longitude = origin.longitude.toFixed(COORDINATE_DECIMALS)
  return MAP_SEARCH_TARGETS.map((target) => {
    const term = encodeURIComponent(SEARCH_TERMS[target])
    return {
      target,
      openStreetMapUrl: `https://www.openstreetmap.org/search?query=${term}#map=${MAP_ZOOM}/${latitude}/${longitude}`,
      googleMapsUrl: `https://www.google.com/maps/search/${term}/@${latitude},${longitude},${MAP_ZOOM}z`,
    }
  })
}
