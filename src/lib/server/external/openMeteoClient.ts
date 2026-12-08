// Open-Meteo client: today's rainfall and maximum temperature, and current PM2.5/PM10, for a coordinate.
import 'server-only'
import { buildServiceUrl } from '@/lib/server/external/externalEndpoints'
import { fetchValidatedJson } from '@/lib/server/external/fetchValidatedJson'
import {
  openMeteoAirQualitySchema,
  openMeteoForecastSchema,
} from '@/lib/schemas/externalApiSchemas'
import type { Coordinates } from '@/lib/types/bridgeTypes'

export interface DailyWeather {
  rainMm: number
  maxTemperatureCelsius: number
}

export interface AirQualityReading {
  pm25: number
  pm10: number
}

/** Returns today's forecast, or null when Open-Meteo fails or omits the values. */
export async function getDailyWeather(location: Coordinates): Promise<DailyWeather | null> {
  const url = buildServiceUrl('openMeteoForecast', '/v1/forecast', {
    latitude: location.latitude,
    longitude: location.longitude,
    daily: 'precipitation_sum,temperature_2m_max',
    timezone: 'auto',
    forecast_days: 1,
  })
  const outcome = await fetchValidatedJson(url, openMeteoForecastSchema, {
    serviceName: 'open-meteo-forecast',
  })
  if (outcome.kind === 'failed') return null
  const rainMm = outcome.data.daily.precipitation_sum[0]
  const maxTemperatureCelsius = outcome.data.daily.temperature_2m_max[0]
  if (
    rainMm === null ||
    rainMm === undefined ||
    maxTemperatureCelsius === null ||
    maxTemperatureCelsius === undefined
  ) {
    return null
  }
  return { rainMm, maxTemperatureCelsius }
}

/** Returns current particulate readings, or null when Open-Meteo fails or omits the values. */
export async function getCurrentAirQuality(
  location: Coordinates,
): Promise<AirQualityReading | null> {
  const url = buildServiceUrl('openMeteoAirQuality', '/v1/air-quality', {
    latitude: location.latitude,
    longitude: location.longitude,
    current: 'pm2_5,pm10',
  })
  const outcome = await fetchValidatedJson(url, openMeteoAirQualitySchema, {
    serviceName: 'open-meteo-air',
  })
  if (outcome.kind === 'failed') return null
  const { pm2_5: pm25, pm10 } = outcome.data.current
  if (pm25 === null || pm10 === null) return null
  return { pm25, pm10 }
}
