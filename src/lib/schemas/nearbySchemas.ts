// Zod schemas for nearby help: the request, each place and the response (re-validated on the client).
import { z } from 'zod'
import { coordinatesSchema } from '@/lib/schemas/planSchemas'

const placeCategorySchema = z.enum(['hospital', 'clinic', 'pharmacy', 'police', 'fireStation'])

export const nearbyRequestSchema = coordinatesSchema

const nearbyPlaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: placeCategorySchema,
  distanceKm: z.number().nonnegative(),
  latitude: z.number(),
  longitude: z.number(),
  /** The place's own phone when OpenStreetMap has one, otherwise the national number for its category. */
  callNumber: z.string(),
  isOwnPhone: z.boolean(),
  directionsUrl: z.url(),
})

export const nearbyResponseSchema = z.object({
  places: z.array(nearbyPlaceSchema),
  isUnavailable: z.boolean(),
  isFromCache: z.boolean(),
  /** True when every mirror failed and the last good answer for this area (up to 24 h old) is shown. */
  isStale: z.boolean(),
})

export type PlaceCategory = z.infer<typeof placeCategorySchema>
export type NearbyPlace = z.infer<typeof nearbyPlaceSchema>
export type NearbyResponse = z.infer<typeof nearbyResponseSchema>
