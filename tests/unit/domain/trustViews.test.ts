// Fact highlighting and the verification timeline.
import {
  buildHighlightSegments,
  findFactEvidence,
  listFacts,
} from '@/lib/domain/trust/factHighlights'
import { buildVerificationTimeline } from '@/lib/domain/trust/verificationTimeline'
import { buildFacts, buildPlan } from '../../support/fixtures'

describe('buildHighlightSegments', () => {
  it('highlights each fact by exact case-insensitive substring and keeps the text intact', () => {
    const text = 'Dadaji takes warf 5 mg and Ecosprin 75; has fever near Andheri.'
    const segments = buildHighlightSegments(
      text,
      buildFacts({
        medicines: ['Warf 5 mg', 'Ecosprin 75'],
        symptoms: ['fever'],
        places: ['Andheri'],
      }),
    )
    expect(segments.map((segment) => segment.text).join('')).toBe(text)
    const facts = segments.flatMap((segment) =>
      segment.kind === 'fact' ? [[segment.text, segment.fact.kind]] : [],
    )
    expect(facts).toEqual([
      ['warf 5 mg', 'medicine'],
      ['Ecosprin 75', 'medicine'],
      ['fever', 'symptom'],
      ['Andheri', 'place'],
    ])
  })

  it('prefers the longer phrase when facts overlap and skips facts not in the text', () => {
    const segments = buildHighlightSegments(
      'severe chest pain',
      buildFacts({ symptoms: ['pain', 'chest pain', 'vomiting'] }),
    )
    expect(segments).toEqual([
      { kind: 'plain', text: 'severe ' },
      {
        kind: 'fact',
        text: 'chest pain',
        fact: { id: 'symptom-1', kind: 'symptom', value: 'chest pain' },
      },
    ])
  })

  it('adds no empty segment when the text starts and ends with a fact', () => {
    const segments = buildHighlightSegments(
      'fever and cough',
      buildFacts({ symptoms: ['fever', 'cough'] }),
    )
    expect(segments.map((segment) => segment.text)).toEqual(['fever', ' and ', 'cough'])
  })

  it('returns one plain segment when nothing matches', () => {
    expect(buildHighlightSegments('hello', buildFacts())).toEqual([
      { kind: 'plain', text: 'hello' },
    ])
  })
})

describe('listFacts', () => {
  it('drops blank values and sorts longest first', () => {
    const facts = listFacts(
      buildFacts({ conditions: ['  ', 'asthma'], claims: ['onion cures dengue'] }),
    )
    expect(facts.map((fact) => fact.value)).toEqual(['onion cures dengue', 'asthma'])
  })
})

describe('findFactEvidence', () => {
  it('returns evidence that mentions the fact', () => {
    const plan = buildPlan({
      evidence: [
        {
          id: 'a',
          kind: 'drugInteraction',
          status: 'warning',
          source: 's',
          summary: 'Warf 5 + Ecosprin: bleeding',
        },
        { id: 'b', kind: 'weather', status: 'clear', source: 's', summary: 'No rain' },
      ],
    })
    expect(
      findFactEvidence({ id: 'm', kind: 'medicine', value: 'ecosprin' }, plan).map(
        (item) => item.id,
      ),
    ).toEqual(['a'])
  })
})

describe('buildVerificationTimeline', () => {
  it('lists rules, extraction, every evidence source, extra notes and the plan in order', () => {
    const plan = buildPlan({
      evidence: [
        {
          id: 'rule-chestPain',
          kind: 'emergencyRule',
          status: 'confirmed',
          source: 'LifeLine emergency rules',
          summary: 'Heart attack',
        },
        {
          id: 'weather-rain',
          kind: 'weather',
          status: 'warning',
          source: 'Open-Meteo',
          sourceUrl: 'https://open-meteo.com/',
          summary: '72 mm rain',
        },
        {
          id: 'air',
          kind: 'airQuality',
          status: 'clear',
          source: 'Open-Meteo AQ',
          summary: 'AQI 40',
        },
      ],
      ledger: [
        { stage: 'plan', label: 'Plan built', outcome: 'warning', source: 'builder' },
        { stage: 'rules', label: 'Rules checked', outcome: 'warning', source: 'rules' },
        { stage: 'extraction', label: 'Gemini read it', outcome: 'pass', source: 'Google Gemini' },
        { stage: 'verification', label: '72 mm rain', outcome: 'warning', source: 'Open-Meteo' },
        { stage: 'verification', label: 'Symptoms noted: 1', outcome: 'pass', source: 'guidance' },
      ],
    })
    const timeline = buildVerificationTimeline(plan)
    expect(timeline.map((step) => step.label)).toEqual([
      'Rules checked',
      'Gemini read it',
      'Heart attack',
      '72 mm rain',
      'AQI 40',
      'Symptoms noted: 1',
      'Plan built',
    ])
    expect(timeline[2]).toMatchObject({ stage: 'rules', outcome: 'pass' })
    expect(timeline[3]).toMatchObject({ outcome: 'warning', sourceUrl: 'https://open-meteo.com/' })
    expect(timeline[4]?.sourceUrl).toBeUndefined()
  })
})
