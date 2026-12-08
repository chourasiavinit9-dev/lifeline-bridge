// Turns raw OpenStreetMap elements into distance-sorted help places with call and directions links.
import { EMERGENCY_NUMBERS } from '@/lib/constants/emergencyNumbers'
import { getDistanceKm } from '@/lib/domain/geo/distance'
import type { NearbyPlace, PlaceCategory } from '@/lib/schemas/nearbySchemas'
import type { OverpassElement } from '@/lib/schemas/externalApiSchemas'
import type { Coordinates } from '@/lib/types/bridgeTypes'

const AMENITY_TO_CATEGORY: Record<string, PlaceCategory> = {
  hospital: 'hospital',
  clinic: 'clinic',
  doctors: 'clinic',
  pharmacy: 'pharmacy',
  police: 'police',
  fire_station: 'fireStation',
}

/** National numbers used when a place has no phone of its own (pharmacies fall back to 112). */
const CATEGORY_EMERGENCY_NUMBER: Record<PlaceCategory, string> = {
  hospital: EMERGENCY_NUMBERS.ambulance,
  clinic: EMERGENCY_NUMBERS.ambulance,
  pharmacy: EMERGENCY_NUMBERS.allEmergencies,
  police: EMERGENCY_NUMBERS.police,
  fireStation: EMERGENCY_NUMBERS.fire,
}

const DISTANCE_DECIMALS = 2
const PHONE_CHARACTERS = /[^\d+]/g

/** Overpass amenity values this app asks for, as a regular-expression alternation. */
export const OVERPASS_AMENITIES = Object.keys(AMENITY_TO_CATEGORY).join('|')

function readPosition(element: OverpassElement): Coordinates | null {
  const latitude = element.lat ?? element.center?.lat
  const longitude = element.lon ?? element.center?.lon
  return latitude === undefined || longitude === undefined ? null : { latitude, longitude }
}

function readPhone(tags: Record<string, string>): string | null {
  const raw = tags.phone ?? tags['contact:phone'] ?? ''
  const separatorIndex = raw.indexOf(';')
  const firstEntry = separatorIndex === -1 ? raw : raw.slice(0, separatorIndex)
  const firstNumber = firstEntry.replace(PHONE_CHARACTERS, '')
  return firstNumber.length > 0 ? firstNumber : null
}

/** OpenStreetMap directions from the user to the place. */
export function buildDirectionsUrl(from: Coordinates, to: Coordinates): string {
  const route = `${from.latitude},${from.longitude};${to.latitude},${to.longitude}`
  return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${encodeURIComponent(route)}`
}

function toNearbyPlace(element: OverpassElement, origin: Coordinates): NearbyPlace | null {
  const tags = element.tags ?? {}
  const category = AMENITY_TO_CATEGORY[tags.amenity ?? '']
  const position = readPosition(element)
  if (!category || !position) return null
  const phone = readPhone(tags)
  const distanceKm = Number(getDistanceKm(origin, position).toFixed(DISTANCE_DECIMALS))
  return {
    id: `${element.type}-${element.id}`,
    name: tags.name ?? tags['name:en'] ?? category,
    category,
    distanceKm,
    ...position,
    callNumber: phone ?? CATEGORY_EMERGENCY_NUMBER[category],
    isOwnPhone: phone !== null,
    directionsUrl: buildDirectionsUrl(origin, position),
  }
}

/** Keeps only usable places, nearest first, capped at maxPlaces. */
export function toNearbyPlaces(
  elements: OverpassElement[],
  origin: Coordinates,
  maxPlaces: number,
): NearbyPlace[] {
  return elements
    .map((element) => toNearbyPlace(element, origin))
    .filter((place): place is NearbyPlace => place !== null)
    .sort((left, right) => left.distanceKm - right.distanceKm)
    .slice(0, maxPlaces)
}
