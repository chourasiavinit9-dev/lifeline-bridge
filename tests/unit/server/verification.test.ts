// Civic hazard checks and running the domain adapters.
import { verifyCivicHazards } from '@/lib/server/verification/civicHazardChecks'
import { runVerification } from '@/lib/server/verification/domainAdapters'
import { buildFacts, silenceLogs, stubFetchByUrl } from '../../support/fixtures'

const delhi = { latitude: 28.61, longitude: 77.21 }

beforeEach(() => silenceLogs())

describe('verifyCivicHazards', () => {
  it('checks rain and heat from one forecast call plus air quality', async () => {
    const fetchMock = stubFetchByUrl({
      '/v1/forecast': { body: { daily: { precipitation_sum: [80], temperature_2m_max: [46] } } },
      '/v1/air-quality': { body: { current: { pm2_5: 150, pm10: 260 } } },
    })
    const outcome = await verifyCivicHazards(buildFacts({ civicEvents: ['flood', 'heat'] }), {
      language: 'en',
      location: delhi,
    })
    expect(outcome.evidence.map((item) => item.id)).toEqual([
      'weather-rain',
      'weather-heat',
      'air-quality',
    ])
    expect(outcome.evidence.every((item) => item.status === 'warning')).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('asks for a location instead of silently skipping checks', async () => {
    const fetchMock = stubFetchByUrl({})
    const outcome = await verifyCivicHazards(
      buildFacts({ civicEvents: ['flood', 'earthquake', 'fire'] }),
      { language: 'en' },
    )
    expect(outcome.evidence.map((item) => [item.kind, item.status])).toEqual([
      ['weather', 'unverified'],
      ['airQuality', 'unverified'],
      ['earthquake', 'unverified'],
    ])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('turns failing sources into unavailable evidence', async () => {
    stubFetchByUrl({
      '/v1/forecast': 'network-error',
      '/v1/air-quality': 'network-error',
      '2.5_day': 'network-error',
    })
    const outcome = await verifyCivicHazards(buildFacts({ civicEvents: ['heat', 'earthquake'] }), {
      language: 'en',
      location: delhi,
    })
    expect(outcome.evidence.map((item) => item.status)).toEqual([
      'unavailable',
      'unavailable',
      'unavailable',
    ])
  })

  it('checks earthquakes near the location', async () => {
    stubFetchByUrl({ '2.5_day': { body: { features: [] } } })
    const outcome = await verifyCivicHazards(buildFacts({ civicEvents: ['earthquake'] }), {
      language: 'en',
      location: delhi,
    })
    expect(outcome.evidence[0]).toMatchObject({ kind: 'earthquake', status: 'clear' })
  })

  it('fact-checks at most two claims and flags them without a key', async () => {
    vi.stubEnv('FACT_CHECK_API_KEY', '')
    const facts = buildFacts({ civicEvents: ['rumour'], claims: ['one', 'two', 'three'] })
    const outcome = await verifyCivicHazards(facts, { language: 'en' })
    expect(outcome.evidence.map((item) => item.id)).toEqual(['fact-check-0', 'fact-check-1'])
    expect(outcome.evidence[0]?.status).toBe('unverified')
    expect(outcome.evidence[0]?.summary).toContain('no fact-check service is configured')
  })

  it('uses published reviews when a key is configured', async () => {
    vi.stubEnv('FACT_CHECK_API_KEY', 'key')
    stubFetchByUrl({ 'claims:search': { body: { claims: [] } } })
    const facts = buildFacts({ civicEvents: ['rumour'], claims: ['claim'] })
    const outcome = await verifyCivicHazards(facts, { language: 'en' })
    expect(outcome.evidence[0]?.status).toBe('unverified')
  })

  it('does nothing for a rumour with no claim text', async () => {
    const outcome = await verifyCivicHazards(buildFacts({ civicEvents: ['rumour'] }), {
      language: 'en',
    })
    expect(outcome).toEqual({ evidence: [], actions: [], ledger: [] })
  })
})

describe('verifyCivicHazards for heat alone', () => {
  it('reports heat and no rainfall verdict', async () => {
    stubFetchByUrl({
      '/v1/forecast': { body: { daily: { precipitation_sum: [80], temperature_2m_max: [46] } } },
      '/v1/air-quality': { body: { current: { pm2_5: 150, pm10: 260 } } },
    })
    const outcome = await verifyCivicHazards(buildFacts({ civicEvents: ['heat'] }), {
      language: 'en',
      location: { latitude: 28.6, longitude: 77.2 },
    })
    const ids = outcome.evidence.map((evidenceItem) => evidenceItem.id)
    expect(ids).toContain('weather-heat')
    expect(ids).not.toContain('weather-rain')
  })
})

describe('runVerification', () => {
  it('runs only the relevant domains', async () => {
    const health = await runVerification(buildFacts({ medicines: ['Warfarin', 'Aspirin'] }), {
      language: 'en',
    })
    expect(health.domains).toEqual(['health'])
    expect(health.outcome.evidence[0]?.kind).toBe('drugInteraction')

    const civic = await runVerification(buildFacts({ civicEvents: ['accident'] }), {
      language: 'en',
    })
    expect(civic.domains).toEqual(['civic'])
    expect(civic.outcome.evidence[0]?.kind).toBe('curatedGuidance')
  })

  it('runs both domains together and none for empty facts', async () => {
    const both = await runVerification(
      buildFacts({ symptoms: ['fever'], civicEvents: ['traffic'] }),
      { language: 'en' },
    )
    expect(both.domains).toEqual(['health', 'civic'])
    const none = await runVerification(buildFacts(), { language: 'en' })
    expect(none).toEqual({ domains: [], outcome: { evidence: [], actions: [], ledger: [] } })
  })
})
