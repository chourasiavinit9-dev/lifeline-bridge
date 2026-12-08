// Civic guidance and the wording of fact-check evidence.
import { buildCivicGuidance } from '@/lib/domain/civic/civicGuidance'
import { assessClaim, assessClaimUnchecked } from '@/lib/domain/civic/factCheckEvidence'

describe('buildCivicGuidance', () => {
  it('returns curated steps for each event, all linked to one NDMA evidence item', () => {
    const outcome = buildCivicGuidance(['flood', 'fire'], 'en')
    expect(outcome.evidence).toEqual([
      expect.objectContaining({
        id: 'civic-guidance',
        kind: 'curatedGuidance',
        source: 'NDMA public safety guidance',
      }),
    ])
    expect(outcome.actions).toHaveLength(4)
    expect(outcome.actions.every((action) => action.evidenceIds[0] === 'civic-guidance')).toBe(true)
    expect(outcome.actions.some((action) => action.text.includes('101'))).toBe(true)
  })

  it('returns nothing when no civic events were detected', () => {
    expect(buildCivicGuidance([], 'en')).toEqual({ evidence: [], actions: [], ledger: [] })
  })

  it('writes the steps in Hindi', () => {
    expect(buildCivicGuidance(['earthquake'], 'hi').actions[0]?.text).toContain('झुकें')
  })
})

describe('fact-check evidence', () => {
  const review = { publisher: 'PIB Fact Check', rating: 'False', url: 'https://example.org/check' }

  it('reports the first published review as a warning with a do-not-forward action', () => {
    const outcome = assessClaim('Drinking hot water cures dengue', 0, [review], 'en')
    expect(outcome.evidence[0]).toMatchObject({
      kind: 'factCheck',
      status: 'warning',
      source: 'Google Fact Check Tools: PIB Fact Check',
      sourceUrl: 'https://example.org/check',
    })
    expect(outcome.evidence[0]?.summary).toContain('“False”')
    expect(outcome.actions[0]?.evidenceIds).toEqual(['fact-check-0'])
  })

  it('flags a claim with no reviews as unverified', () => {
    const outcome = assessClaim('A very long claim '.repeat(10), 1, [], 'en')
    expect(outcome.evidence[0]?.status).toBe('unverified')
    expect(outcome.evidence[0]?.summary).toContain('…')
    expect(outcome.actions).toEqual([])
  })

  it('says a claim is unverified because no fact-check key is configured', () => {
    const outcome = assessClaimUnchecked({
      claim: 'Salt water stops the virus',
      claimIndex: 0,
      reason: 'notConfigured',
      language: 'en',
    })
    expect(outcome.evidence[0]?.status).toBe('unverified')
    expect(outcome.evidence[0]?.summary).toContain('no fact-check service is configured')
    expect(outcome.ledger[0]?.outcome).toBe('warning')
  })

  it('says a claim is unverified because the fact-check service failed', () => {
    const outcome = assessClaimUnchecked({
      claim: 'x',
      claimIndex: 1,
      reason: 'failed',
      language: 'hi',
    })
    expect(outcome.evidence[0]?.status).toBe('unavailable')
    expect(outcome.evidence[0]?.summary).toContain('संपर्क नहीं हो सका')
  })
})
