// Distance, placeholder filling, symptom guidance and combining verification outcomes.
import { getDistanceKm } from '@/lib/domain/geo/distance'
import { buildSymptomGuidance } from '@/lib/domain/health/symptomGuidance'
import { combineOutcomes } from '@/lib/domain/plan/verificationOutcome'
import { pickText } from '@/lib/i18n/localizedText'
import { buildFacts } from '../../support/fixtures'

describe('getDistanceKm', () => {
  it('computes Delhi to Mumbai at roughly 1150 km', () => {
    const distance = getDistanceKm(
      { latitude: 28.6139, longitude: 77.209 },
      { latitude: 19.076, longitude: 72.8777 },
    )
    expect(distance).toBeGreaterThan(1140)
    expect(distance).toBeLessThan(1160)
  })

  it('is zero for the same point', () => {
    expect(getDistanceKm({ latitude: 10, longitude: 10 }, { latitude: 10, longitude: 10 })).toBe(0)
  })
})

describe('pickText', () => {
  it('fills placeholders and leaves unknown ones visible', () => {
    expect(
      pickText({ en: 'Call {number} {missing}', hi: '{number} पर कॉल' }, 'en', { number: 112 }),
    ).toBe('Call 112 {missing}')
    expect(pickText({ en: 'x', hi: '{number} पर कॉल' }, 'hi', { number: '108' })).toBe('108 पर कॉल')
  })
})

describe('buildSymptomGuidance', () => {
  it('lists reported symptoms and conditions in one see-a-doctor action', () => {
    const outcome = buildSymptomGuidance(
      buildFacts({ symptoms: ['fever'], conditions: ['diabetes'] }),
      'en',
    )
    expect(outcome.actions[0]?.text).toContain('fever, diabetes')
    expect(outcome.ledger[0]?.label).toContain('2')
  })

  it('returns nothing without symptoms or conditions', () => {
    expect(buildSymptomGuidance(buildFacts(), 'en')).toEqual({
      evidence: [],
      actions: [],
      ledger: [],
    })
  })
})

describe('combineOutcomes', () => {
  it('concatenates in order', () => {
    const first = {
      evidence: [],
      actions: [],
      ledger: [{ stage: 'rules' as const, label: '1', outcome: 'pass' as const, source: 's' }],
    }
    const second = {
      evidence: [],
      actions: [],
      ledger: [{ stage: 'plan' as const, label: '2', outcome: 'pass' as const, source: 's' }],
    }
    expect(combineOutcomes([first, second]).ledger.map((entry) => entry.label)).toEqual(['1', '2'])
  })
})
