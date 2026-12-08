// The SOS message and turning map elements into nearby places.
import { buildDirectionsUrl, toNearbyPlaces } from '@/lib/domain/nearby/nearbyPlaces'
import { buildLocationUrl, buildShareLinks, buildSosMessage } from '@/lib/domain/sos/sosMessage'
import { buildFacts, buildPlan } from '../../support/fixtures'

const origin = { latitude: 28.6, longitude: 77.2 }

describe('buildSosMessage', () => {
  it('includes the situation, first action, location link and the 112 line', () => {
    const plan = buildPlan({ facts: buildFacts({ summary: 'Father has chest pain' }) })
    const message = buildSosMessage({
      plan,
      language: 'en',
      location: { latitude: 28.613901, longitude: 77.209 },
    })
    expect(message.split('\n')).toEqual([
      'SOS from LifeLine Bridge',
      'Situation: Father has chest pain',
      'First step: Keep this list.',
      'Location: https://www.openstreetmap.org/?mlat=28.61390&mlon=77.20900#map=17/28.61390/77.20900',
      'If anyone is in danger, call 112.',
    ])
  })

  it('says when location is not shared, skips a missing action and truncates long text', () => {
    const plan = buildPlan({
      actions: [],
      sourceText: 'x '.repeat(200),
      facts: buildFacts({ summary: '' }),
    })
    const message = buildSosMessage({ plan, language: 'hi' })
    expect(message).toContain('लोकेशन: साझा नहीं की गई')
    expect(message).not.toContain('पहला कदम')
    expect(message.split('\n')[1]?.endsWith('…')).toBe(true)
  })

  it('builds WhatsApp and SMS links that only prefill the text', () => {
    const links = buildShareLinks('Help & come')
    expect(links.whatsappUrl).toBe('https://wa.me/?text=Help%20%26%20come')
    expect(links.smsUrl).toBe('sms:?&body=Help%20%26%20come')
    expect(buildLocationUrl(origin)).toContain('mlat=28.60000')
  })
})

describe('toNearbyPlaces', () => {
  it('maps, filters and sorts OpenStreetMap elements nearest first', () => {
    const places = toNearbyPlaces(
      [
        {
          type: 'node',
          id: 1,
          lat: 28.62,
          lon: 77.2,
          tags: { amenity: 'hospital', name: 'City Hospital', phone: '+91 11 2345 6789; 011 999' },
        },
        { type: 'way', id: 2, center: { lat: 28.601, lon: 77.2 }, tags: { amenity: 'pharmacy' } },
        {
          type: 'node',
          id: 3,
          lat: 28.7,
          lon: 77.2,
          tags: { amenity: 'fire_station', 'name:en': 'Fire Station 3' },
        },
        { type: 'node', id: 4, lat: 28.6, lon: 77.2, tags: { amenity: 'school' } },
        { type: 'node', id: 5, tags: { amenity: 'police' } },
        { type: 'node', id: 6, lat: 28.6, lon: 77.21 },
      ],
      origin,
      10,
    )
    expect(places.map((place) => place.id)).toEqual(['way-2', 'node-1', 'node-3'])
    expect(places[0]).toMatchObject({
      name: 'pharmacy',
      category: 'pharmacy',
      callNumber: '112',
      isOwnPhone: false,
    })
    expect(places[1]).toMatchObject({
      name: 'City Hospital',
      callNumber: '+911123456789',
      isOwnPhone: true,
    })
    expect(places[2]).toMatchObject({ name: 'Fire Station 3', callNumber: '101' })
  })

  it('caps the number of places and reads contact:phone', () => {
    const elements = Array.from({ length: 5 }, (_, index) => ({
      type: 'node' as const,
      id: index,
      lat: 28.6 + index / 100,
      lon: 77.2,
      tags: { amenity: 'police', 'contact:phone': '100' },
    }))
    const places = toNearbyPlaces(elements, origin, 2)
    expect(places).toHaveLength(2)
    expect(places[0]?.callNumber).toBe('100')
  })

  it('builds an OpenStreetMap directions link', () => {
    expect(buildDirectionsUrl(origin, { latitude: 28.7, longitude: 77.3 })).toBe(
      'https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=28.6%2C77.2%3B28.7%2C77.3',
    )
  })
})
