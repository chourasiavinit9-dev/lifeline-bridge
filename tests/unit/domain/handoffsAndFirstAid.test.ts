// First-aid guides and the FHIR, CAP and Open311 drafts.
import { detectEmergencies } from '@/lib/domain/emergency/emergencyRules'
import { buildFirstAidGuides } from '@/lib/domain/emergency/firstAidGuides'
import { FIRST_AID_TABLE } from '@/lib/domain/emergency/firstAidTable'
import { buildCapAlert, escapeXml } from '@/lib/domain/handoff/capAlert'
import { buildFhirBundle } from '@/lib/domain/handoff/fhirBundle'
import { buildOpen311Report } from '@/lib/domain/handoff/open311Report'
import { buildFacts, buildPlan } from '../../support/fixtures'

describe('first-aid guides', () => {
  it('maps each fired rule to cited steps that start with calling for help', () => {
    const guides = buildFirstAidGuides(
      detectEmergencies('He is not breathing after the accident, rider injured', 'en'),
      'en',
    )
    expect(guides.map((guide) => guide.ruleId)).toEqual(['notBreathing', 'roadAccidentInjury'])
    expect(guides[0]?.steps[0]).toMatch(/108|112/)
    expect(guides[0]?.source).toContain('American Heart Association')
  })

  it('has cited steps for every emergency rule, each beginning with a call step in both languages', () => {
    for (const entry of Object.values(FIRST_AID_TABLE)) {
      expect(entry.sourceUrl).toMatch(/^https:\/\//)
      expect(entry.steps[0]?.en).toMatch(/112|108|14416/)
      expect(entry.steps[0]?.hi).toMatch(/112|108|14416/)
    }
  })

  it('writes steps in Hindi', () => {
    const [guide] = buildFirstAidGuides(detectEmergencies('heat stroke', 'hi'), 'hi')
    expect(guide?.steps[1]).toContain('छाया')
  })
})

describe('buildFhirBundle', () => {
  it('creates an anonymous draft collection with medicines, conditions, symptoms and issues', () => {
    const ids = ['id-1', 'id-2', 'id-3', 'id-4', 'id-5', 'id-6']
    const createId = () => ids.shift() ?? 'id-extra'
    const plan = buildPlan({
      facts: buildFacts({
        medicines: ['Warfarin'],
        conditions: ['diabetes'],
        symptoms: ['dizziness'],
      }),
      evidence: [
        {
          id: 'i',
          kind: 'drugInteraction',
          status: 'warning',
          source: 's',
          summary: 'Warfarin + Aspirin: bleeding',
        },
        { id: 'w', kind: 'weather', status: 'warning', source: 's', summary: 'ignored' },
      ],
    })
    const bundle = JSON.parse(
      buildFhirBundle(plan, {
        createId,
        issuedAt: '2026-12-08T10:00:00.000Z',
      }),
    )
    expect(bundle).toMatchObject({
      resourceType: 'Bundle',
      type: 'collection',
      timestamp: '2026-12-08T10:00:00.000Z',
    })
    const types = bundle.entry.map(
      (item: { resource: { resourceType: string } }) => item.resource.resourceType,
    )
    expect(types).toEqual([
      'Patient',
      'MedicationStatement',
      'Condition',
      'Observation',
      'DetectedIssue',
    ])
    expect(bundle.entry[1].resource.subject.reference).toBe('urn:uuid:id-1')
    expect(bundle.meta.tag[0].code).toBe('draft')
  })
})

describe('buildCapAlert', () => {
  const civicPlan = buildPlan({
    status: 'emergency',
    facts: buildFacts({ civicEvents: ['flood'], summary: 'Street <flooded> & rising' }),
  })

  it('creates a draft CAP 1.2 alert with escaped text and a location circle', () => {
    const xml = buildCapAlert(civicPlan, {
      identifier: 'abc',
      issuedAt: new Date('2026-12-08T10:00:00.000Z'),
      location: { latitude: 19.07601, longitude: 72.87765 },
    })
    expect(xml).toContain('<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">')
    expect(xml).toContain('<status>Draft</status>')
    expect(xml).toContain('<sent>2026-12-08T10:00:00+00:00</sent>')
    expect(xml).toContain('<category>Met</category>')
    expect(xml).toContain('<urgency>Immediate</urgency><severity>Severe</severity>')
    expect(xml).toContain('Street &#60;flooded&#62; &#38; rising')
    expect(xml).toContain('<circle>19.0760,72.8777 1</circle>')
  })

  it('describes a missing location and uses milder urgency outside emergencies', () => {
    const xml = buildCapAlert(
      { ...civicPlan, status: 'act' },
      { identifier: 'x', issuedAt: new Date() },
    )
    expect(xml).toContain('Location not shared')
    expect(xml).toContain('<urgency>Expected</urgency>')
  })

  it('describes the source text when there is no summary', () => {
    const plan = buildPlan({
      sourceText: 'Smoke on floor 3',
      facts: buildFacts({ civicEvents: ['fire'], summary: '' }),
    })
    expect(buildCapAlert(plan, { identifier: 'x', issuedAt: new Date() })).toContain(
      '<description>Smoke on floor 3</description>',
    )
  })

  it('returns undefined without a civic event', () => {
    expect(buildCapAlert(buildPlan(), { identifier: 'x', issuedAt: new Date() })).toBeUndefined()
  })

  it('escapes quotes and apostrophes too', () => {
    expect(escapeXml(`"it's"`)).toBe('&#34;it&#39;s&#34;')
  })
})

describe('buildOpen311Report', () => {
  it('maps the first civic event to a service code with coordinates and places', () => {
    const plan = buildPlan({
      facts: buildFacts({ civicEvents: ['accident'], places: ['NH48'], summary: 'Crash' }),
    })
    const report = JSON.parse(buildOpen311Report(plan, { latitude: 28.5, longitude: 77.1 }) ?? '{}')
    expect(report).toMatchObject({
      service_code: 'road_accident',
      description: 'Crash',
      lat: 28.5,
      long: 77.1,
      address_string: 'NH48',
    })
    expect(report.attribute.draft).toBe(true)
  })

  it('omits the location when not shared and falls back to the source text', () => {
    const plan = buildPlan({
      sourceText: 'smoke from building',
      facts: buildFacts({ civicEvents: ['fire'], summary: '' }),
    })
    const report = JSON.parse(buildOpen311Report(plan) ?? '{}')
    expect(report.lat).toBeUndefined()
    expect(report.description).toBe('smoke from building')
    expect(report.address_string).toBeUndefined()
  })

  it('returns undefined without a civic event', () => {
    expect(buildOpen311Report(buildPlan())).toBeUndefined()
  })
})
