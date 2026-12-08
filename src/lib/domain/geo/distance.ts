// Great-circle distance between two coordinates (haversine formula).
import type { Coordinates } from '@/lib/types/bridgeTypes'

const EARTH_RADIUS_KM = 6371
const DEGREES_IN_HALF_TURN = 180

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / DEGREES_IN_HALF_TURN
}

/** Returns the distance in kilometres between two points on Earth. */
export function getDistanceKm(from: Coordinates, to: Coordinates): number {
  const latitudeDelta = toRadians(to.latitude - from.latitude)
  const longitudeDelta = toRadians(to.longitude - from.longitude)
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(haversine))
}
