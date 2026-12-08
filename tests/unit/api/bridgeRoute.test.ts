// POST /api/bridge: success, validation, rate limit and safe errors.
import { POST } from '@/app/api/bridge/route'
import { bridgePlanSchema } from '@/lib/schemas/planSchemas'
import { silenceLogs, stubFetchByUrl } from '../../support/fixtures'
import { MEDIA_SAMPLES } from '../../support/mediaSamples'

let clientCounter = 0

function postBridge(body: unknown, headers: Record<string, string> = {}) {
  clientCounter += 1
  return POST(
    new Request('http://localhost/api/bridge', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': `10.0.0.${clientCounter}`,
        ...headers,
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )
}

beforeEach(() => {
  silenceLogs()
  stubFetchByUrl({})
})

describe('POST /api/bridge', () => {
  it('returns a schema-valid emergency plan for chest pain', async () => {
    const response = await postBridge({ text: 'My father has chest pain', language: 'en' })
    const plan = bridgePlanSchema.parse(await response.json())
    expect(response.status).toBe(200)
    expect(plan.status).toBe('emergency')
    expect(plan.actions[0]?.kind).toBe('call')
    expect(plan.safetyNet).toContain('112')
  })

  it('returns a degraded medicine plan when only rules can run', async () => {
    const response = await postBridge({ text: 'Warfarin 5 mg and Ecosprin 75 daily' })
    const plan = bridgePlanSchema.parse(await response.json())
    expect(plan.status).toBe('degraded')
    expect(plan.aiMode).toBe('rules')
    expect(plan.evidence.some((item) => item.kind === 'drugInteraction')).toBe(true)
  })

  it('verifies civic hazards at a shared location', async () => {
    stubFetchByUrl({
      '/v1/forecast': { body: { daily: { precipitation_sum: [90], temperature_2m_max: [30] } } },
    })
    const response = await postBridge({
      text: 'Flooding on our street',
      location: { latitude: 19.07, longitude: 72.87 },
    })
    const plan = bridgePlanSchema.parse(await response.json())
    expect(plan.domains).toEqual(['civic'])
    expect(plan.evidence.find((item) => item.id === 'weather-rain')?.status).toBe('warning')
  })

  it('returns MEDIA_REJECTED for a photo that is not really an image', async () => {
    const response = await postBridge({ text: 'see photo', image: { base64: MEDIA_SAMPLES.pdf } })
    const body = await response.json()
    expect(response.status).toBe(400)
    expect(body.error).toBe('MEDIA_REJECTED')
  })

  it('accepts a photo-only request', async () => {
    const response = await postBridge({ image: { base64: MEDIA_SAMPLES.jpeg } })
    expect(response.status).toBe(200)
  })

  it('rejects empty text with field-level issues', async () => {
    const response = await postBridge({ text: '   ' })
    const body = await response.json()
    expect(response.status).toBe(400)
    expect(body.issues[0].path).toBe('text')
  })

  it('rejects out-of-range coordinates and unknown languages', async () => {
    expect(
      (await postBridge({ text: 'flood', location: { latitude: 200, longitude: 0 } })).status,
    ).toBe(400)
    expect((await postBridge({ text: 'flood', language: 'fr' })).status).toBe(400)
  })

  it('rejects a non-JSON content type and an oversized body', async () => {
    expect((await postBridge({ text: 'x' }, { 'content-type': 'text/plain' })).status).toBe(415)
    expect((await postBridge({ text: 'x'.repeat(4_000_000) })).status).toBe(413)
  })

  it('rate limits a single client after ten requests', async () => {
    const headers = { 'x-forwarded-for': '203.0.113.99' }
    const statuses: number[] = []
    for (let attempt = 0; attempt < 11; attempt += 1) {
      const response = await POST(
        new Request('http://localhost/api/bridge', {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...headers },
          body: JSON.stringify({ text: 'fever' }),
        }),
      )
      statuses.push(response.status)
    }
    expect(statuses.slice(0, 10).every((status) => status === 200)).toBe(true)
    expect(statuses[10]).toBe(429)
  })
})
