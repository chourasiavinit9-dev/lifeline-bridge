// Geometry on the globe: great-circle distance and the box around a point.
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

const KM_PER_DEGREE = 111.32
/** Keeps the east-west span finite near the poles. */
const MIN_LATITUDE_SCALE = 0.1

export interface BoundingBox {
  west: number
  south: number
  east: number
  north: number
}

/** A box reaching about radiusKm from the centre in each direction, for area queries. */
export function buildBoundingBox(center: Coordinates, radiusKm: number): BoundingBox {
  const latitudeSpan = radiusKm / KM_PER_DEGREE
  const scale = Math.max(Math.cos(toRadians(center.latitude)), MIN_LATITUDE_SCALE)
  const longitudeSpan = latitudeSpan / scale
  return {
    west: center.longitude - longitudeSpan,
    south: center.latitude - latitudeSpan,
    east: center.longitude + longitudeSpan,
    north: center.latitude + latitudeSpan,
  }
}
