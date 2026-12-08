// Nearby help, first aid and professional handoffs served by the built app.
import { expect, test } from './support/appTest'

test.describe('life-saving actions API', () => {
  test('nearby help returns OpenStreetMap places nearest first with call and directions links', async ({
    request,
  }) => {
    const response = await request.post('/api/nearby', {
      data: { latitude: 28.6139, longitude: 77.209 },
    })
    const body = await response.json()
    expect(body.isUnavailable).toBe(false)
    expect(body.places[0].name).toBe('Corner Pharmacy')
    expect(body.places.map((place: { distanceKm: number }) => place.distanceKm)).toEqual(
      [...body.places.map((place: { distanceKm: number }) => place.distanceKm)].sort(
        (a, b) => a - b,
      ),
    )
    expect(body.places[0].directionsUrl).toContain('openstreetmap.org/directions')
  })

  test('an emergency plan carries cited first-aid steps and health handoffs', async ({
    request,
  }) => {
    const response = await request.post('/api/bridge', {
      data: { text: 'Grandfather is unconscious, takes Warf 5 mg' },
    })
    const plan = await response.json()
    expect(plan.firstAid[0].steps[0]).toMatch(/108|112/)
    expect(plan.firstAid[0].source).toBeTruthy()
    expect(JSON.parse(plan.handoffs.fhirBundleJson).resourceType).toBe('Bundle')
    const verified = await request.post('/api/packet/verify', {
      data: { packet: plan.handoffs.clinicianPacket },
    })
    expect((await verified.json()).isValid).toBe(true)
    const tampered = await request.post('/api/packet/verify', {
      data: { packet: `${plan.handoffs.clinicianPacket}x` },
    })
    expect((await tampered.json()).isValid).toBe(false)
  })

  test('a civic plan carries CAP and Open311 drafts', async ({ request }) => {
    const response = await request.post('/api/bridge', {
      data: { text: 'Flooding near the underpass', location: { latitude: 28.6, longitude: 77.2 } },
    })
    const plan = await response.json()
    expect(plan.handoffs.capAlertXml).toContain('<status>Draft</status>')
    expect(JSON.parse(plan.handoffs.open311Json).service_code).toBe('flooding_waterlogging')
  })
})
