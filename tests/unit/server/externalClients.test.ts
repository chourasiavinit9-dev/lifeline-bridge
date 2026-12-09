// Outbound clients: URLs, validated JSON and failure handling.
import { buildServiceUrl, getServiceBaseUrl } from '@/lib/server/external/externalEndpoints'
import { searchClaimReviews } from '@/lib/server/external/factCheckClient'
import { fetchValidatedJson } from '@/lib/server/external/fetchValidatedJson'
import { getCurrentAirQuality, getDailyWeather } from '@/lib/server/external/openMeteoClient'
import { getNearbyEarthquakes } from '@/lib/server/external/usgsClient'
import { z } from 'zod'
import { silenceLogs, stubFetchByUrl } from '../../support/fixtures'

const mumbai = { latitude: 19.076, longitude: 72.8777 }

beforeEach(() => silenceLogs())

describe('externalEndpoints', () => {
  it('uses real hosts by default and the override base in tests', () => {
    expect(getServiceBaseUrl('usgs')).toBe('https://earthquake.usgs.gov')
    vi.stubEnv('EXTERNAL_API_BASE_URL_OVERRIDE', 'http://127.0.0.1:4010')
    expect(buildServiceUrl('usgs', '/feed', { a: 1 }).toString()).toBe(
      'http://127.0.0.1:4010/usgs/feed?a=1',
    )
  })

  it.each(['https://attacker.example', 'http://127.0.0.1.attacker.example', 'file:///tmp/fake'])(
    'ignores an override that is not on this machine: %s',
    (override) => {
      vi.stubEnv('EXTERNAL_API_BASE_URL_OVERRIDE', override)
      expect(getServiceBaseUrl('gemini')).toBe('https://generativelanguage.googleapis.com')
    },
  )
})

describe('fetchValidatedJson', () => {
  const schema = z.object({ value: z.number() })

  it('returns validated data', async () => {
    stubFetchByUrl({ 'example.org': { body: { value: 3 } } })
    expect(
      await fetchValidatedJson(new URL('https://example.org'), schema, { serviceName: 't' }),
    ).toEqual({
      kind: 'ok',
      data: { value: 3 },
    })
  })

  it.each([
    ['an HTTP error', { status: 503, body: {} }],
    ['a schema mismatch', { body: { value: 'three' } }],
    ['a network error', 'network-error' as const],
  ])('fails softly on %s', async (_label, reply) => {
    stubFetchByUrl({ 'example.org': reply })
    expect(
      await fetchValidatedJson(new URL('https://example.org'), schema, { serviceName: 't' }),
    ).toEqual({
      kind: 'failed',
    })
  })
})

describe('openMeteoClient', () => {
  it('reads today’s rain and maximum temperature', async () => {
    stubFetchByUrl({
      '/v1/forecast': { body: { daily: { precipitation_sum: [72.4], temperature_2m_max: [31] } } },
    })
    expect(await getDailyWeather(mumbai)).toEqual({ rainMm: 72.4, maxTemperatureCelsius: 31 })
  })

  it('returns null for missing values or failures', async () => {
    stubFetchByUrl({
      '/v1/forecast': { body: { daily: { precipitation_sum: [null], temperature_2m_max: [31] } } },
    })
    expect(await getDailyWeather(mumbai)).toBeNull()
    stubFetchByUrl({ '/v1/forecast': { status: 500, body: {} } })
    expect(await getDailyWeather(mumbai)).toBeNull()
  })

  it('reads current particulates and handles gaps', async () => {
    stubFetchByUrl({ '/v1/air-quality': { body: { current: { pm2_5: 80, pm10: 140 } } } })
    expect(await getCurrentAirQuality(mumbai)).toEqual({ pm25: 80, pm10: 140 })
    stubFetchByUrl({ '/v1/air-quality': { body: { current: { pm2_5: null, pm10: 140 } } } })
    expect(await getCurrentAirQuality(mumbai)).toBeNull()
    stubFetchByUrl({ '/v1/air-quality': 'network-error' })
    expect(await getCurrentAirQuality(mumbai)).toBeNull()
  })
})

describe('usgsClient', () => {
  it('keeps only quakes inside the radius with a magnitude', async () => {
    stubFetchByUrl({
      '2.5_day': {
        body: {
          features: [
            {
              properties: { mag: 4.1, place: 'near Mumbai' },
              geometry: { coordinates: [72.9, 19.1, 10] },
            },
            {
              properties: { mag: null, place: 'no magnitude' },
              geometry: { coordinates: [72.9, 19.1, 10] },
            },
            { properties: { mag: 6, place: null }, geometry: { coordinates: [72.95, 19.2, 10] } },
            {
              properties: { mag: 7, place: 'Japan' },
              geometry: { coordinates: [139.7, 35.7, 10] },
            },
          ],
        },
      },
    })
    const quakes = await getNearbyEarthquakes(mumbai, 300)
    expect(quakes?.map((quake) => quake.place)).toEqual(['near Mumbai', 'unknown location'])
  })

  it('returns null when the feed fails', async () => {
    stubFetchByUrl({ '2.5_day': { status: 502, body: {} } })
    expect(await getNearbyEarthquakes(mumbai, 300)).toBeNull()
  })
})

describe('factCheckClient', () => {
  it('reports notConfigured without an API key and never calls the network', async () => {
    vi.stubEnv('FACT_CHECK_API_KEY', '')
    const fetchMock = stubFetchByUrl({})
    expect(await searchClaimReviews('claim')).toEqual({ kind: 'notConfigured' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('maps reviews and fills missing publisher or rating', async () => {
    vi.stubEnv('FACT_CHECK_API_KEY', 'test-key')
    stubFetchByUrl({
      'claims:search': {
        body: {
          claims: [
            {
              claimReview: [
                {
                  publisher: { name: 'PIB' },
                  textualRating: 'False',
                  url: 'https://pib.example/1',
                },
              ],
            },
            { claimReview: [{ url: 'https://other.example/2' }] },
            {},
          ],
        },
      },
    })
    expect(await searchClaimReviews('onion cures dengue')).toEqual({
      kind: 'reviews',
      reviews: [
        { publisher: 'PIB', rating: 'False', url: 'https://pib.example/1' },
        { publisher: 'Unknown publisher', rating: 'Unrated', url: 'https://other.example/2' },
      ],
    })
  })

  it('returns no reviews when nothing matches and failed when the service errors', async () => {
    vi.stubEnv('FACT_CHECK_API_KEY', 'test-key')
    stubFetchByUrl({ 'claims:search': { body: {} } })
    expect(await searchClaimReviews('x')).toEqual({ kind: 'reviews', reviews: [] })
    stubFetchByUrl({ 'claims:search': { status: 403, body: {} } })
    expect(await searchClaimReviews('x')).toEqual({ kind: 'failed' })
  })
})
