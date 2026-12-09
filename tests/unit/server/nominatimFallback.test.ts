// Nominatim nearby layer: policy rules (identified, paced, cached) and its place between Overpass and the cache.
import { requestedUrls, silenceLogs, stubFetchByUrl } from '../../support/fixtures'

const mumbai = { latitude: 19.07612, longitude: 72.87771 }
const hospitalReply = [
  {
    osm_type: 'node',
    osm_id: 11,
    lat: '19.0770',
    lon: '72.8780',
    type: 'hospital',
    name: 'Fallback Hospital',
    extratags: { phone: '+91 22 1234 5678' },
  },
]
const NOMINATIM = 'nominatim.openstreetmap.org'
const OVERPASS_DOWN = {
  overpass: 'network-error' as const,
  'maps.mail.ru': 'network-error' as const,
}

/** Fresh modules, so each test has its own pacer and caches. */
async function loadFresh() {
  vi.resetModules()
  const client = await import('@/lib/server/external/nominatimClient')
  const service = await import('@/lib/server/nearby/nearbyService')
  return { ...client, ...service }
}

/** Lets the paced requests run without waiting for real seconds. */
async function settle<TValue>(pending: Promise<TValue>): Promise<TValue> {
  await vi.advanceTimersByTimeAsync(10_000)
  return pending
}

beforeEach(() => {
  silenceLogs()
  vi.useFakeTimers({ now: new Date('2026-12-09T10:00:00Z') })
})
afterEach(() => vi.useRealTimers())

describe('Nominatim client', () => {
  it('asks for three amenities in a box, identified and without the exact position', async () => {
    const { fetchNominatimElements } = await loadFresh()
    const fetchMock = stubFetchByUrl({ [NOMINATIM]: { body: hospitalReply } })
    const elements = await settle(fetchNominatimElements(mumbai, 5))
    expect(elements).toHaveLength(3)
    expect(elements?.[0]?.tags).toMatchObject({ amenity: 'hospital', name: 'Fallback Hospital' })
    const urls = requestedUrls(fetchMock)
    expect(urls.map((url) => url.searchParams.get('q'))).toEqual([
      '[hospital]',
      '[pharmacy]',
      '[police]',
    ])
    expect(urls[0]?.searchParams.get('bounded')).toBe('1')
    expect(String(urls[0])).not.toContain('19.07612')
    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers)
    expect(headers.get('user-agent')).toContain('github.com/chourasiavinit9-dev/lifeline-bridge')
  })

  it('sends at most one request per second', async () => {
    const { fetchNominatimElements } = await loadFresh()
    const sentAt: number[] = []
    vi.stubGlobal('fetch', () => {
      sentAt.push(Date.now())
      return Promise.resolve(Response.json(hospitalReply))
    })
    await settle(fetchNominatimElements(mumbai, 5))
    const gaps = sentAt.slice(1).map((time, index) => time - (sentAt[index] ?? 0))
    expect(gaps).toHaveLength(2)
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(1000)
  })

  it('refuses instead of queueing when too many lookups are waiting', async () => {
    const { fetchNominatimElements } = await loadFresh()
    const fetchMock = stubFetchByUrl({ [NOMINATIM]: { body: hospitalReply } })
    const lookups = Array.from({ length: 12 }, (_unused, index) =>
      fetchNominatimElements({ latitude: index, longitude: 1 }, 5),
    )
    await vi.advanceTimersByTimeAsync(60_000)
    const answers = await Promise.all(lookups)
    expect(answers.some((answer) => answer === null)).toBe(true)
    expect(fetchMock.mock.calls.length).toBeLessThan(12 * 3)
  })

  it('reuses an answer for 24 hours, then asks again', async () => {
    const { fetchNominatimElements } = await loadFresh()
    const fetchMock = stubFetchByUrl({ [NOMINATIM]: { body: hospitalReply } })
    await settle(fetchNominatimElements(mumbai, 5))
    vi.setSystemTime(new Date('2026-12-10T09:00:00Z'))
    await settle(fetchNominatimElements(mumbai, 5))
    expect(fetchMock).toHaveBeenCalledTimes(3)
    vi.setSystemTime(new Date('2026-12-10T11:00:00Z'))
    await settle(fetchNominatimElements(mumbai, 5))
    expect(fetchMock).toHaveBeenCalledTimes(6)
  })

  it.each([
    ['is down', 'network-error' as const],
    ['answers with something else', { body: { error: 'blocked' } }],
  ])('stops after one request and returns null when the server %s', async (_state, reply) => {
    const { fetchNominatimElements } = await loadFresh()
    const fetchMock = stubFetchByUrl({ [NOMINATIM]: reply })
    expect(await settle(fetchNominatimElements(mumbai, 5))).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('can be switched off without a code change', async () => {
    vi.stubEnv('NOMINATIM_DISABLED', '1')
    const { fetchNominatimElements } = await loadFresh()
    const fetchMock = stubFetchByUrl({})
    expect(await fetchNominatimElements(mumbai, 5)).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('nearby layers with Nominatim', () => {
  it('is used only when every Overpass mirror fails, and its places carry call numbers', async () => {
    const { getNearbyHelp } = await loadFresh()
    stubFetchByUrl({ ...OVERPASS_DOWN, [NOMINATIM]: { body: hospitalReply } })
    const response = await settle(getNearbyHelp(mumbai))
    expect(response).toMatchObject({ isUnavailable: false, isStale: false })
    expect(response.places[0]).toMatchObject({
      name: 'Fallback Hospital',
      callNumber: '+912212345678',
    })
  })

  it('is not asked while Overpass answers', async () => {
    const { getNearbyHelp } = await loadFresh()
    const fetchMock = stubFetchByUrl({ overpass: { body: { elements: [] } } })
    await settle(getNearbyHelp(mumbai))
    expect(requestedUrls(fetchMock).some((url) => url.host === NOMINATIM)).toBe(false)
  })

  it('falls through to unavailable when it lists nothing there', async () => {
    const { getNearbyHelp } = await loadFresh()
    stubFetchByUrl({ ...OVERPASS_DOWN, [NOMINATIM]: { body: [] } })
    expect(await settle(getNearbyHelp(mumbai))).toMatchObject({ isUnavailable: true })
  })
})
