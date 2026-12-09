// Traffic reports: recognition, TomTom verification (with and without a key, failures) and the actions that follow.
import { POST } from '@/app/api/bridge/route'
import { assessTraffic } from '@/lib/domain/civic/trafficEvidence'
import { extractFactsWithRules } from '@/lib/domain/extraction/ruleBasedExtractor'
import { bridgePlanSchema } from '@/lib/schemas/planSchemas'
import { verifyCivicHazards } from '@/lib/server/verification/civicHazardChecks'
import { buildFacts, requestedUrls, silenceLogs, stubFetchByUrl } from '../../support/fixtures'

const andheri = { latitude: 19.1197, longitude: 72.8468 }
const incidents = {
  incidents: [
    { properties: { iconCategory: 9, magnitudeOfDelay: 1, from: 'Gate A', to: 'Gate B' } },
    { properties: { iconCategory: 8, magnitudeOfDelay: 4, from: 'Andheri flyover', to: null } },
  ],
}

function checkTraffic(location: typeof andheri | undefined = andheri) {
  return verifyCivicHazards(buildFacts({ civicEvents: ['traffic'] }), {
    language: 'en',
    ...(location && { location }),
  })
}

beforeEach(() => silenceLogs())

describe('recognising messy traffic reports', () => {
  it.each([
    'jam on Western Express Highway, ambulance stuck',
    'road blocked after accident near Andheri',
    'the road is blocked at the signal',
    'रास्ता बंद है, गाड़ियां खड़ी हैं',
  ])('treats "%s" as a traffic event', (report) => {
    expect(extractFactsWithRules(report).civicEvents).toContain('traffic')
  })
})

describe('verifying a traffic report', () => {
  it('stays unverified without a key and never calls TomTom', async () => {
    vi.stubEnv('TOMTOM_API_KEY', '')
    const fetchMock = stubFetchByUrl({})
    const { evidence } = await checkTraffic()
    expect(evidence[0]).toMatchObject({ kind: 'traffic', status: 'unverified' })
    expect(evidence[0]?.summary).toContain('no traffic source configured')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('names the worst current incident and advises avoiding it', async () => {
    vi.stubEnv('TOMTOM_API_KEY', 'test-tomtom-key')
    const fetchMock = stubFetchByUrl({ 'api.tomtom.com': { body: incidents } })
    const outcome = await checkTraffic()
    expect(outcome.evidence[0]).toMatchObject({ status: 'warning' })
    expect(outcome.evidence[0]?.summary).toContain('2 current incident(s)')
    expect(outcome.evidence[0]?.summary).toContain('road closed (Andheri flyover)')
    expect(outcome.actions[0]).toMatchObject({ kind: 'avoid', evidenceIds: ['traffic-incidents'] })
    const requested = requestedUrls(fetchMock)[0]
    expect(requested?.pathname).toBe('/traffic/services/5/incidentDetails')
    const [west, south, east, north] = (requested?.searchParams.get('bbox') ?? '').split(',')
    expect(Number(west)).toBeLessThan(andheri.longitude)
    expect(Number(south)).toBeLessThan(andheri.latitude)
    expect(Number(east)).toBeGreaterThan(andheri.longitude)
    expect(Number(north)).toBeGreaterThan(andheri.latitude)
  })

  it('does not treat an empty incident list as disproving the report', async () => {
    vi.stubEnv('TOMTOM_API_KEY', 'test-tomtom-key')
    stubFetchByUrl({ 'api.tomtom.com': { body: { incidents: [] } } })
    const outcome = await checkTraffic()
    expect(outcome.evidence[0]).toMatchObject({ status: 'unverified' })
    expect(outcome.evidence[0]?.summary).toContain('does not rule out your report')
    expect(outcome.actions).toEqual([])
  })

  it('accepts an incident that carries only its category', async () => {
    vi.stubEnv('TOMTOM_API_KEY', 'test-tomtom-key')
    stubFetchByUrl({
      'api.tomtom.com': { body: { incidents: [{ properties: { iconCategory: 6 } }] } },
    })
    const outcome = await checkTraffic()
    expect(outcome.evidence[0]?.summary).toContain('for example: traffic jam.')
  })

  it('asks for a location before calling TomTom', async () => {
    vi.stubEnv('TOMTOM_API_KEY', 'test-tomtom-key')
    const fetchMock = stubFetchByUrl({})
    const { evidence } = await verifyCivicHazards(buildFacts({ civicEvents: ['traffic'] }), {
      language: 'en',
    })
    expect(evidence[0]?.summary).toContain('share your location')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['an HTTP error', { status: 429, body: {} }],
    ['a network error', 'network-error' as const],
    ['a malformed response', { body: { incidents: [{ properties: { iconCategory: 'six' } }] } }],
  ])('reports the source as unavailable on %s', async (_failure, reply) => {
    vi.stubEnv('TOMTOM_API_KEY', 'test-tomtom-key')
    stubFetchByUrl({ 'api.tomtom.com': reply })
    const outcome = await checkTraffic()
    expect(outcome.evidence[0]).toMatchObject({ status: 'unavailable' })
    expect(outcome.evidence[0]?.summary).toContain('could not be reached')
  })

  it('labels an unlisted category as an incident, in Hindi too', () => {
    const outcome = assessTraffic([{ category: 3, delayMagnitude: 1 }], 5, 'hi')
    expect(outcome.evidence[0]?.summary).toContain('घटना')
    expect(outcome.evidence[0]?.summary).not.toContain('(')
  })
})

describe('plan for a traffic report', () => {
  async function bridgeReport(text: string) {
    stubFetchByUrl({})
    const response = await POST(
      new Request('http://localhost/api/bridge', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.9.0.1' },
        body: JSON.stringify({ text, location: andheri }),
      }),
    )
    return bridgePlanSchema.parse(await response.json())
  }

  it('advises another route, letting emergency vehicles pass and drafts an Open311 report', async () => {
    const plan = await bridgeReport('jam on Western Express Highway, ambulance stuck')
    const steps = plan.actions.map((action) => action.text).join(' ')
    expect(steps).toContain('Take another route')
    expect(steps).toContain('Let emergency vehicles pass')
    expect(JSON.parse(plan.handoffs.open311Json ?? '{}')).toMatchObject({
      service_code: 'traffic_signal_or_jam',
      lat: andheri.latitude,
    })
  })

  it('puts calling 112 first for an accident with injuries', async () => {
    const plan = await bridgeReport('road blocked after accident near Andheri, two people injured')
    expect(plan.status).toBe('emergency')
    expect(plan.actions[0]?.text).toContain('112')
    expect(plan.facts.civicEvents).toEqual(expect.arrayContaining(['accident', 'traffic']))
  })
})
