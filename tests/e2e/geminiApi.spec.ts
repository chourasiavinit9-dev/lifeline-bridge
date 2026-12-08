// Gemini paths against the fake server: success, model fallback, AI down, photo and voice.
import { expect, test } from './support/appTest'

const JPEG_SAMPLE = Buffer.concat([
  Buffer.from('ffd8ffe000104a464946', 'hex'),
  Buffer.alloc(32),
]).toString('base64')
const WEBM_SAMPLE = Buffer.concat([Buffer.from('1a45dfa3', 'hex'), Buffer.alloc(32)]).toString(
  'base64',
)

type LedgerEntry = { stage: string; label: string }
const extractionLabel = (plan: { ledger: LedgerEntry[] }) =>
  plan.ledger.find((entry) => entry.stage === 'extraction')?.label ?? ''

test.describe('Gemini extraction (fake Gemini server)', () => {
  test('happy path: a confident extraction becomes a verified plan', async ({ request }) => {
    const response = await request.post('/api/bridge', {
      data: { text: 'Taking Warf 5 mg and Ecosprin 75 daily' },
    })
    const plan = await response.json()
    expect(plan.aiMode).toBe('gemini')
    expect(extractionLabel(plan)).toContain('e2e-primary')
    expect(plan.evidence.some((item: { kind: string }) => item.kind === 'drugInteraction')).toBe(
      true,
    )
  })

  test('503 on the primary model falls back to the backup model', async ({ request }) => {
    const response = await request.post('/api/bridge', {
      data: { text: '[overload] Taking Dolo 650 for fever' },
    })
    const plan = await response.json()
    expect(plan.aiMode).toBe('gemini')
    expect(extractionLabel(plan)).toContain('e2e-backup')
  })

  test('AI down: the plan degrades to rules and still carries the safety net', async ({
    request,
  }) => {
    const response = await request.post('/api/bridge', {
      data: { text: '[ai-down] Warfarin and aspirin together' },
    })
    const plan = await response.json()
    expect(response.status()).toBe(200)
    expect(plan.status).toBe('degraded')
    expect(plan.aiMode).toBe('rules')
    expect(plan.safetyNet).toContain('112')
  })

  test('photo: medicines read from a prescription are verified', async ({ request }) => {
    const response = await request.post('/api/bridge', { data: { image: { base64: JPEG_SAMPLE } } })
    const plan = await response.json()
    expect(plan.sourceText).toContain('Warfarin 5 mg')
    expect(plan.evidence.some((item: { kind: string }) => item.kind === 'drugInteraction')).toBe(
      true,
    )
  })

  test('voice note: an emergency heard in audio fires the emergency rules', async ({ request }) => {
    const response = await request.post('/api/bridge', { data: { audio: { base64: WEBM_SAMPLE } } })
    const plan = await response.json()
    expect(plan.status).toBe('emergency')
    expect(plan.emergencies.map((match: { ruleId: string }) => match.ruleId)).toContain(
      'notBreathing',
    )
  })
})
