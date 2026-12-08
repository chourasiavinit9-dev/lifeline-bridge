// Plan status, action ranking and plan assembly.
import { detectEmergencies } from '@/lib/domain/emergency/emergencyRules'
import { buildPlan, rankActions, type PlanInput } from '@/lib/domain/plan/planBuilder'
import { decidePlanStatus } from '@/lib/domain/plan/planStatus'
import { buildFacts } from '../../support/fixtures'

function buildInput(overrides: Partial<PlanInput> = {}): PlanInput {
  return {
    language: 'en',
    sourceText: 'source',
    facts: buildFacts({ medicines: ['Metformin'] }),
    emergencies: [],
    domains: [],
    verification: { evidence: [], actions: [], ledger: [] },
    extraction: { mode: 'gemini', confidence: 0.9, ledger: [] },
    isInjectionSuspected: false,
    isFromCache: false,
    ...overrides,
  }
}

describe('decidePlanStatus', () => {
  const base = {
    emergencyCount: 0,
    aiMode: 'gemini' as const,
    aiConfidence: 0.9,
    isInjectionSuspected: false,
    hasFindings: true,
  }

  it('lets an emergency win over every other signal', () => {
    expect(
      decidePlanStatus({ ...base, emergencyCount: 1, aiMode: 'rules', isInjectionSuspected: true }),
    ).toBe('emergency')
  })

  it('is degraded when only rules ran', () => {
    expect(decidePlanStatus({ ...base, aiMode: 'rules' })).toBe('degraded')
  })

  it('asks for review on low confidence or suspected injection', () => {
    expect(decidePlanStatus({ ...base, aiConfidence: 0.4 })).toBe('review')
    expect(decidePlanStatus({ ...base, isInjectionSuspected: true })).toBe('review')
  })

  it('asks for review when nothing at all was extracted, however confident the AI is', () => {
    expect(decidePlanStatus({ ...base, aiConfidence: 1, hasFindings: false })).toBe('review')
  })

  it('is act when the AI is confident and nothing is wrong', () => {
    expect(decidePlanStatus(base)).toBe('act')
  })
})

describe('rankActions', () => {
  it('orders by urgency, keeps order within a level, removes duplicate ids and ranks from 1', () => {
    const ranked = rankActions([
      { id: 'b', kind: 'do', text: 'B', evidenceIds: [], urgency: 2 },
      { id: 'a', kind: 'call', text: 'A', evidenceIds: [], urgency: 0 },
      { id: 'c', kind: 'avoid', text: 'C', evidenceIds: [], urgency: 2 },
      { id: 'b', kind: 'do', text: 'B again', evidenceIds: [], urgency: 1 },
    ])
    expect(ranked.map((action) => [action.id, action.rank])).toEqual([
      ['a', 1],
      ['b', 2],
      ['c', 3],
    ])
  })
})

describe('buildPlan', () => {
  it('puts emergency calls first and links them to rule evidence', () => {
    const emergencies = detectEmergencies('He has chest pain', 'en')
    const plan = buildPlan(
      buildInput({
        emergencies,
        verification: {
          evidence: [],
          actions: [{ id: 'guide', kind: 'do', text: 'Guide', evidenceIds: [], urgency: 2 }],
          ledger: [],
        },
      }),
    )
    expect(plan.status).toBe('emergency')
    expect(plan.headline).toBe('Emergency: call 108 now')
    expect(plan.actions[0]).toMatchObject({ id: 'emergency-chestPain', kind: 'call', rank: 1 })
    expect(plan.evidence[0]).toMatchObject({ id: 'rule-chestPain', kind: 'emergencyRule' })
    expect(plan.ledger[0]).toMatchObject({ stage: 'rules', outcome: 'warning' })
  })

  it('records every pipeline stage in order and always carries the safety net', () => {
    const plan = buildPlan(
      buildInput({
        extraction: {
          mode: 'rules',
          confidence: 0,
          ledger: [{ stage: 'extraction', label: 'x', outcome: 'warning', source: 's' }],
        },
      }),
    )
    expect(plan.status).toBe('degraded')
    expect(plan.ledger.map((entry) => entry.stage)).toEqual(['rules', 'extraction', 'plan'])
    expect(plan.ledger[0]?.label).toContain('none fired')
    expect(plan.safetyNet).toBe('If anyone is in danger, call 112.')
    expect(plan.headline).toContain('AI unavailable')
  })

  it('marks the plan ledger as passed only for an act plan', () => {
    expect(buildPlan(buildInput()).ledger.at(-1)?.outcome).toBe('pass')
    expect(buildPlan(buildInput({ isInjectionSuspected: true })).ledger.at(-1)?.outcome).toBe(
      'warning',
    )
  })
})
