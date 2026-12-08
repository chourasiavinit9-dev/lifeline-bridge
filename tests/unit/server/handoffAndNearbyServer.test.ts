import { POST as postNearby } from '@/app/api/nearby/route'
import { POST as postPacketVerify } from '@/app/api/packet/verify/route'
import {
  buildPacketPayload,
  signClinicianPacket,
  verifyClinicianPacket,
} from '@/lib/server/handoff/clinicianPacket'
import { attachHandoffs } from '@/lib/server/handoff/handoffBuilder'
import { buildOverpassQuery, fetchOverpassElements } from '@/lib/server/external/overpassClient'
import { buildFacts, buildPlan, silenceLogs, stubFetchByUrl } from '../../support/fixtures'

const SECRET = 'unit-test-signing-secret-1234567890'

beforeEach(() => {
  silenceLogs()
  vi.stubEnv('PACKET_SIGNING_SECRET', SECRET)
})

function jsonRequest(url: string, body: unknown, clientIp: string) {
  return new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': clientIp },
    body: JSON.stringify(body),
  })
}

describe('clinician packet', () => {
  const plan = buildPlan({
    status: 'review',
    facts: buildFacts({ medicines: ['Warfarin', 'Aspirin'], conditions: ['AF'] }),
    evidence: [
      {
        id: 'i',
        kind: 'drugInteraction',
        status: 'warning',
        source: 's',
        summary: 'bleeding risk',
      },
    ],
  })
  const payload = buildPacketPayload(plan, '2026-12-08T10:00:00.000Z')

  it('signs a compact payload that verifies back to the same contents', () => {
    const packet = signClinicianPacket(payload) ?? ''
    expect(packet.split('.')).toHaveLength(2)
    expect(verifyClinicianPacket(packet)).toEqual({ isValid: true, payload })
    expect(payload).toMatchObject({
      status: 'review',
      medicines: ['Warfarin', 'Aspirin'],
      warnings: ['bleeding risk'],
    })
  })

  it('detects any edit to the payload or signature', () => {
    const [encoded = '', signature = ''] = (signClinicianPacket(payload) ?? '').split('.')
    const forged = Buffer.from(JSON.stringify({ ...payload, medicines: ['Paracetamol'] })).toString(
      'base64url',
    )
    expect(verifyClinicianPacket(`${forged}.${signature}`)).toEqual({ isValid: false })
    expect(verifyClinicianPacket(`${encoded}.${signature.slice(0, -2)}xx`)).toEqual({
      isValid: false,
    })
    expect(verifyClinicianPacket(`${encoded}.short`)).toEqual({ isValid: false })
    expect(verifyClinicianPacket('no-dot')).toEqual({ isValid: false })
  })

  it('rejects a correctly signed packet whose payload is not a valid summary', () => {
    vi.stubEnv('PACKET_SIGNING_SECRET', SECRET)
    const signedGarbage = signClinicianPacket({ ...payload, v: 1 })?.replace(
      /^[^.]+/,
      Buffer.from('not json').toString('base64url'),
    )
    expect(verifyClinicianPacket(signedGarbage ?? '')).toEqual({ isValid: false })
  })

  it('does not sign or verify without a long enough secret', () => {
    vi.stubEnv('PACKET_SIGNING_SECRET', 'short')
    expect(signClinicianPacket(payload)).toBeUndefined()
    vi.stubEnv('PACKET_SIGNING_SECRET', undefined)
    expect(verifyClinicianPacket('a.b')).toEqual({ isValid: false })
  })
})

describe('attachHandoffs', () => {
  it('adds FHIR and a signed packet for health plans', () => {
    const plan = attachHandoffs(buildPlan({ domains: ['health'] }))
    expect(JSON.parse(plan.handoffs.fhirBundleJson ?? '{}').resourceType).toBe('Bundle')
    expect(plan.handoffs.clinicianPacket).toBeDefined()
    expect(plan.handoffs.capAlertXml).toBeUndefined()
  })

  it('adds CAP and Open311 drafts for civic plans', () => {
    const plan = attachHandoffs(
      buildPlan({ domains: ['civic'], facts: buildFacts({ civicEvents: ['flood'] }) }),
      {
        latitude: 19,
        longitude: 72,
      },
    )
    expect(plan.handoffs.capAlertXml).toContain('<circle>')
    expect(plan.handoffs.open311Json).toContain('flooding_waterlogging')
    expect(plan.handoffs.fhirBundleJson).toBeUndefined()
  })

  it('omits the packet when signing is not configured and adds nothing for empty domains', () => {
    vi.stubEnv('PACKET_SIGNING_SECRET', '')
    expect(
      attachHandoffs(buildPlan({ domains: ['health'] })).handoffs.clinicianPacket,
    ).toBeUndefined()
    expect(attachHandoffs(buildPlan({ domains: [] })).handoffs).toEqual({})
  })
})

describe('POST /api/packet/verify', () => {
  it('returns isValid with the payload for a genuine packet and isValid false for a tampered one', async () => {
    const packet =
      signClinicianPacket(buildPacketPayload(buildPlan(), '2026-12-08T10:00:00.000Z')) ?? ''
    const genuine = await postPacketVerify(
      jsonRequest('http://localhost/api/packet/verify', { packet }, '10.1.0.1'),
    )
    expect(await genuine.json()).toMatchObject({ isValid: true, payload: { v: 1 } })
    const tampered = await postPacketVerify(
      jsonRequest('http://localhost/api/packet/verify', { packet: `x${packet}` }, '10.1.0.1'),
    )
    expect(await tampered.json()).toEqual({ isValid: false })
  })

  it('validates the body', async () => {
    const response = await postPacketVerify(
      jsonRequest('http://localhost/api/packet/verify', { packet: '' }, '10.1.0.2'),
    )
    expect(response.status).toBe(400)
  })
})

describe('Overpass client and nearby route', () => {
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

  it('builds a query from validated numbers only', () => {
    const query = buildOverpassQuery({ latitude: 12.97, longitude: 77.59 }, 5000)
    expect(query).toContain('around:5000,12.97,77.59')
    expect(query).toContain('hospital|clinic|doctors|pharmacy|police|fire_station')
  })

  it('falls back to the next Overpass mirror when the main one is at capacity', async () => {
    const fetchMock = stubFetchByUrl({
      'overpass-api.de': { status: 502, body: {} },
      'overpass.kumi.systems': { body: overpassBody },
    })
    vi.useFakeTimers()
    const pending = fetchOverpassElements({ latitude: 1, longitude: 2 }, 100)
    await vi.advanceTimersByTimeAsync(1000)
    expect(await pending).toHaveLength(1)
    expect(fetchMock.mock.calls.map(([url]) => (url instanceof URL ? url.host : ''))).toEqual([
      'overpass-api.de',
      'overpass-api.de',
      'overpass.kumi.systems',
    ])
    vi.useRealTimers()
  })

  it('posts the query and returns elements, or null on failure', async () => {
    const fetchMock = stubFetchByUrl({ '/api/interpreter': { body: overpassBody } })
    expect(await fetchOverpassElements({ latitude: 1, longitude: 2 }, 100)).toHaveLength(1)
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST')
    stubFetchByUrl({ '/api/interpreter': { status: 429, body: {} } })
    vi.useFakeTimers()
    const pending = fetchOverpassElements({ latitude: 1, longitude: 2 }, 100)
    await vi.advanceTimersByTimeAsync(1000)
    expect(await pending).toBeNull()
    vi.useRealTimers()
  })

  it('returns distance-sorted places and serves the next nearby call from cache', async () => {
    const fetchMock = stubFetchByUrl({ '/api/interpreter': { body: overpassBody } })
    const first = await postNearby(
      jsonRequest('http://localhost/api/nearby', { latitude: 12.97, longitude: 77.59 }, '10.2.0.1'),
    )
    expect(await first.json()).toMatchObject({
      isUnavailable: false,
      isFromCache: false,
      places: [{ name: 'Test Hospital', callNumber: '108' }],
    })
    const second = await postNearby(
      jsonRequest(
        'http://localhost/api/nearby',
        { latitude: 12.9701, longitude: 77.5899 },
        '10.2.0.1',
      ),
    )
    expect((await second.json()).isFromCache).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('reports unavailable instead of failing when Overpass is down', async () => {
    stubFetchByUrl({ '/api/interpreter': 'network-error' })
    const response = await postNearby(
      jsonRequest('http://localhost/api/nearby', { latitude: -33.9, longitude: 18.4 }, '10.2.0.2'),
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ places: [], isUnavailable: true, isFromCache: false })
  })

  it('rejects invalid coordinates', async () => {
    const response = await postNearby(
      jsonRequest('http://localhost/api/nearby', { latitude: 'x' }, '10.2.0.3'),
    )
    expect(response.status).toBe(400)
  })
})
