// Evidence built from weather, air and earthquake readings.
import {
  assessAirQuality,
  assessEarthquakes,
  assessHeat,
  assessRainfall,
  assessUnchecked,
} from '@/lib/domain/civic/hazardEvidence'

describe('hazard evidence', () => {
  it('turns heavy rain into a warning with an avoid-travel action', () => {
    const outcome = assessRainfall(72, 'en')
    expect(outcome.evidence[0]).toMatchObject({ kind: 'weather', status: 'warning' })
    expect(outcome.evidence[0]?.summary).toContain('72.0 mm')
    expect(outcome.evidence[0]?.summary).toContain('heavy rain')
    expect(outcome.actions[0]?.evidenceIds).toEqual(['weather-rain'])
    expect(outcome.ledger[0]?.outcome).toBe('warning')
  })

  it('reports light rain as clear with no action', () => {
    const outcome = assessRainfall(3, 'en')
    expect(outcome.evidence[0]?.status).toBe('clear')
    expect(outcome.actions).toEqual([])
    expect(outcome.ledger[0]?.outcome).toBe('pass')
  })

  it('classifies heat and localises the category label', () => {
    expect(assessHeat(46, 'en').evidence[0]?.summary).toContain('heat wave')
    expect(assessHeat(46, 'hi').evidence[0]?.summary).toContain('लू')
    expect(assessHeat(30, 'en').evidence[0]?.status).toBe('clear')
  })

  it('warns on poor air quality and stays clear on good air', () => {
    expect(assessAirQuality(150, 200, 'en').evidence[0]?.status).toBe('warning')
    expect(assessAirQuality(10, 20, 'en').evidence[0]?.status).toBe('clear')
  })

  it('reports the strongest nearby earthquake', () => {
    const outcome = assessEarthquakes(
      [
        { magnitude: 3.1, place: 'A', distanceKm: 50 },
        { magnitude: 5.2, place: 'Uttarkashi', distanceKm: 120.4 },
      ],
      300,
      'en',
    )
    expect(outcome.evidence[0]?.summary).toBe(
      'M5.2 earthquake 120 km away (Uttarkashi) in the last 24 hours.',
    )
    expect(outcome.actions).toHaveLength(1)
  })

  it('reports no nearby earthquake as clear', () => {
    const outcome = assessEarthquakes([], 300, 'en')
    expect(outcome.evidence[0]).toMatchObject({ status: 'clear' })
    expect(outcome.evidence[0]?.summary).toContain('300 km')
  })

  it('flags a failed source as unavailable and a missing location as unverified', () => {
    const failed = assessUnchecked('weather', 'unavailable', 'en')
    expect(failed.evidence[0]).toMatchObject({
      status: 'unavailable',
      source: 'Open-Meteo forecast (IMD thresholds)',
    })
    expect(failed.ledger[0]?.outcome).toBe('warning')
    const noLocation = assessUnchecked('earthquake', 'needsLocation', 'en')
    expect(noLocation.evidence[0]?.status).toBe('unverified')
    expect(noLocation.evidence[0]?.summary).toContain('Share your location')
  })
})
