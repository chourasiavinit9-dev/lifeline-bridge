// The bridge API on the built app: emergencies, verified civic reports and rejected input.
import { expect, test } from './support/appTest'

test.describe('bridge API', () => {
  test('chest pain always produces an emergency plan with a call action first', async ({
    request,
  }) => {
    const response = await request.post('/api/bridge', {
      data: { text: 'My father has chest pain and is sweating', language: 'en' },
    })
    const plan = await response.json()
    expect(response.status()).toBe(200)
    expect(plan.status).toBe('emergency')
    expect(plan.actions[0].kind).toBe('call')
    expect(plan.safetyNet).toContain('112')
  })

  test('a flood report at a location is verified against the forecast and the IMD threshold', async ({
    request,
  }) => {
    const response = await request.post('/api/bridge', {
      data: {
        text: 'Heavy rain and flooding on our street',
        location: { latitude: 28.6, longitude: 77.2 },
      },
    })
    const plan = await response.json()
    const rain = plan.evidence.find((item: { id: string }) => item.id === 'weather-rain')
    expect(rain.status).toBe('warning')
    expect(rain.summary).toContain('72.0 mm')
  })

  test('invalid input gets a generic 400 without internals', async ({ request }) => {
    const response = await request.post('/api/bridge', { data: { text: '' } })
    const text = await response.text()
    expect(response.status()).toBe(400)
    expect(text).not.toMatch(/stack|at Object|node_modules/)
  })
})
