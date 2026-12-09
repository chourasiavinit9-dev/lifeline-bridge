// Base URLs of every outbound service; tests point them all at a local fake via EXTERNAL_API_BASE_URL_OVERRIDE.
import 'server-only'
import { readServerEnv } from '@/lib/server/serverEnv'

const EXTERNAL_SERVICES = {
  openMeteoForecast: 'https://api.open-meteo.com',
  openMeteoAirQuality: 'https://air-quality-api.open-meteo.com',
  usgs: 'https://earthquake.usgs.gov',
  factCheck: 'https://factchecktools.googleapis.com',
  overpass: 'https://overpass-api.de',
  overpassKumi: 'https://overpass.kumi.systems',
  overpassCoffee: 'https://overpass.private.coffee',
  overpassMailRu: 'https://maps.mail.ru/osm/tools/overpass',
  overpassRu: 'https://overpass.openstreetmap.ru',
  tomtom: 'https://api.tomtom.com',
  nominatim: 'https://nominatim.openstreetmap.org',
  gemini: 'https://generativelanguage.googleapis.com',
} as const

export type ExternalService = keyof typeof EXTERNAL_SERVICES

/** Returns the base URL for a service: the real host, or `<override>/<service>` in E2E runs. */
export function getServiceBaseUrl(service: ExternalService): string {
  const override = readServerEnv().EXTERNAL_API_BASE_URL_OVERRIDE
  return override ? `${override}/${service}` : EXTERNAL_SERVICES[service]
}

/** Builds a full URL for a service path with query parameters. */
export function buildServiceUrl(
  service: ExternalService,
  path: string,
  query: Record<string, string | number>,
): URL {
  const url = new URL(`${getServiceBaseUrl(service)}${path}`)
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value))
  return url
}
