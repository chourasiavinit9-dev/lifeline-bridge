// Overpass mirrors, the fallback layers of the nearby route and map-search links.
import { POST as postNearby } from '@/app/api/nearby/route'
import { buildMapSearchLinks } from '@/lib/domain/nearby/mapSearchLinks'
import { buildOverpassQuery, fetchOverpassElements } from '@/lib/server/external/overpassClient'
import { silenceLogs, stubFetchByUrl } from '../../support/fixtures'

const overpassBody = {
  elements: [
    {
      type: 'node',
      id: 7,
      lat: 12.98,
      lon: 77.6,
      tags: { amenity: 'hospital', name: 'Test Hospital' },
    },
  ],
}
const ALL_MIRRORS_DOWN = {
  'overpass-api.de': { status: 502, body: {} },
  'overpass.kumi.systems': { status: 200, body: { not: 'overpass' } },
  'overpass.private.coffee': 'network-error' as const,
  'maps.mail.ru': { status: 504, body: {} },
  'overpass.openstreetmap.ru': 'network-error' as const,
}

function postLocation(latitude: number, longitude: number) {
  return postNearby(
    new Request('http://localhost/api/nearby', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': `10.3.${Math.round(latitude)}.1`,
      },
      body: JSON.stringify({ latitude, longitude }),
    }),
  )
}

beforeEach(() => silenceLogs())
afterEach(() => vi.useRealTimers())

describe('Overpass client', () => {
  it('builds a query from validated numbers only', () => {
    const query = buildOverpassQuery({ latitude: 12.97, longitude: 77.59 }, 5000)
    expect(query).toContain('around:5000,12.97,77.59')
    expect(query).toContain('hospital|clinic|doctors|pharmacy|police|fire_station')
  })

  it('takes the first good answer from the first wave of mirrors', async () => {
    const fetchMock = stubFetchByUrl({
      'overpass-api.de': { status: 502, body: {} },
      'overpass.kumi.systems': { body: overpassBody },
    })
    expect(await fetchOverpassElements({ latitude: 1, longitude: 2 }, 100)).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST')
  })

  it('asks the second wave only when the whole first wave fails', async () => {
    const fetchMock = stubFetchByUrl({
      ...ALL_MIRRORS_DOWN,
      'maps.mail.ru': { body: overpassBody },
    })
    expect(await fetchOverpassElements({ latitude: 1, longitude: 2 }, 100)).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(5)
  })

  it('returns null when every mirror fails or answers with an error page', async () => {
    stubFetchByUrl(ALL_MIRRORS_DOWN)
    expect(await fetchOverpassElements({ latitude: 1, longitude: 2 }, 100)).toBeNull()
  })
})

describe('POST /api/nearby fallback layers', () => {
  it('layer 1: serves a repeat lookup in the same ~110 m cell from the fresh cache', async () => {
    const fetchMock = stubFetchByUrl({ 'overpass-api.de': { body: overpassBody } })
    const first = await (await postLocation(12.97, 77.59)).json()
    expect(first).toMatchObject({
      isUnavailable: false,
      isFromCache: false,
      isStale: false,
      places: [{ name: 'Test Hospital', callNumber: '108' }],
    })
    const second = await (await postLocation(12.9701, 77.5899)).json()
    expect(second).toMatchObject({ isFromCache: true, isStale: false })
    expect(
      fetchMock.mock.calls.filter(([url]) => url instanceof URL && url.host === 'overpass-api.de'),
    ).toHaveLength(1)
  })

  it('layer 3: serves the last good answer, marked stale, when every mirror fails later', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-08T10:00:00Z') })
    stubFetchByUrl({ 'overpass-api.de': { body: overpassBody } })
    await postLocation(20.5, 78.9)
    vi.setSystemTime(new Date('2026-12-08T10:15:00Z'))
    stubFetchByUrl(ALL_MIRRORS_DOWN)
    const stale = await (await postLocation(20.5, 78.9)).json()
    expect(stale).toMatchObject({
      isUnavailable: false,
      isFromCache: true,
      isStale: true,
      places: [{ name: 'Test Hospital' }],
    })
  })

  it('layer 4: reports unavailable (never invented places) when nothing is cached and all mirrors fail', async () => {
    stubFetchByUrl(ALL_MIRRORS_DOWN)
    const response = await postLocation(-33.9, 18.4)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      places: [],
      isUnavailable: true,
      isFromCache: false,
      isStale: false,
    })
  })

  it('rejects invalid coordinates', async () => {
    const response = await postNearby(
      new Request('http://localhost/api/nearby', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"latitude":"x"}',
      }),
    )
    expect(response.status).toBe(400)
  })
})

describe('buildMapSearchLinks', () => {
  it('opens real OpenStreetMap and Google Maps searches at the user’s coordinates', () => {
    const links = buildMapSearchLinks({ latitude: 28.6139, longitude: 77.209 })
    expect(links.map((link) => link.target)).toEqual(['hospital', 'pharmacy', 'policeStation'])
    expect(links[2]).toEqual({
      target: 'policeStation',
      openStreetMapUrl:
        'https://www.openstreetmap.org/search?query=police%20station#map=15/28.61390/77.20900',
      googleMapsUrl: 'https://www.google.com/maps/search/police%20station/@28.61390,77.20900,15z',
    })
  })
})
