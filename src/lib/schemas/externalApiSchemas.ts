// Zod schemas for the parts of external API responses this app reads (weather, quakes, fact checks, traffic, places).
import { z } from 'zod'

export const openMeteoForecastSchema = z.object({
  daily: z.object({
    precipitation_sum: z.array(z.number().nullable()).min(1),
    temperature_2m_max: z.array(z.number().nullable()).min(1),
  }),
})

export const openMeteoAirQualitySchema = z.object({
  current: z.object({
    pm2_5: z.number().nullable(),
    pm10: z.number().nullable(),
  }),
})

export const usgsFeedSchema = z.object({
  features: z.array(
    z.object({
      properties: z.object({
        mag: z.number().nullable(),
        place: z.string().nullable(),
      }),
      geometry: z.object({
        coordinates: z.tuple([z.number(), z.number()]).rest(z.number()),
      }),
    }),
  ),
})

export const factCheckResponseSchema = z.object({
  claims: z
    .array(
      z.object({
        claimReview: z
          .array(
            z.object({
              publisher: z.object({ name: z.string().optional() }).optional(),
              textualRating: z.string().optional(),
              url: z.url(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
})

export const tomtomIncidentsSchema = z.object({
  incidents: z.array(
    z.object({
      properties: z.object({
        iconCategory: z.number().int(),
        magnitudeOfDelay: z.number().int().nullish(),
        from: z.string().nullish(),
        to: z.string().nullish(),
      }),
    }),
  ),
})

const overpassPointSchema = z.object({ lat: z.number(), lon: z.number() })

export const overpassResponseSchema = z.object({
  elements: z.array(
    z.object({
      type: z.enum(['node', 'way', 'relation']),
      id: z.number(),
      lat: z.number().optional(),
      lon: z.number().optional(),
      center: overpassPointSchema.optional(),
      tags: z.record(z.string(), z.string()).optional(),
    }),
  ),
})

const numericText = z.string().transform(Number).pipe(z.number())

export const nominatimSearchSchema = z.array(
  z.object({
    osm_type: z.enum(['node', 'way', 'relation']),
    osm_id: z.number(),
    lat: numericText,
    lon: numericText,
    type: z.string(),
    name: z.string().optional(),
    extratags: z.record(z.string(), z.string()).nullish(),
  }),
)

export type NominatimPlace = z.infer<typeof nominatimSearchSchema>[number]
export type OverpassElement = z.infer<typeof overpassResponseSchema>['elements'][number]
