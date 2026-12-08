// Medicine lookup, interactions and duplicate ingredients.
import { findCatalogEntry } from '@/lib/domain/health/medicineCatalog'
import { verifyMedicines } from '@/lib/domain/health/medicineVerification'

describe('verifyMedicines', () => {
  it('flags a major interaction resolved through brand names', () => {
    const outcome = verifyMedicines(['Warf 5', 'Ecosprin 75'], 'en')
    const interaction = outcome.evidence.find((item) => item.kind === 'drugInteraction')
    expect(interaction?.status).toBe('warning')
    expect(interaction?.summary).toContain('Warf 5 + Ecosprin 75')
    expect(interaction?.source).toContain('DailyMed')
    expect(outcome.actions[0]).toMatchObject({ id: 'avoid-flagged-medicines', kind: 'avoid' })
    expect(outcome.actions[0]?.evidenceIds).toContain(interaction?.id)
    expect(outcome.ledger[0]?.outcome).toBe('warning')
  })

  it('detects the same ingredient in two products', () => {
    const outcome = verifyMedicines(['Dolo 650', 'Combiflam'], 'en')
    const duplicate = outcome.evidence.find((item) => item.kind === 'duplicateIngredient')
    expect(duplicate?.summary).toContain('paracetamol')
  })

  it('marks unknown medicines as unverified instead of guessing', () => {
    const outcome = verifyMedicines(['Metformin', 'Zyxolin'], 'en')
    const unknown = outcome.evidence.find((item) => item.status === 'unverified')
    expect(unknown?.summary).toContain('Zyxolin')
  })

  it('reports a clear result when several known medicines do not interact', () => {
    const outcome = verifyMedicines(['Metformin', 'Omez'], 'en')
    expect(outcome.evidence).toEqual([
      expect.objectContaining({ id: 'medicine-clear', status: 'clear' }),
    ])
    expect(outcome.ledger[0]?.outcome).toBe('pass')
    expect(outcome.actions.map((action) => action.id)).toEqual(['carry-medicine-list'])
  })

  it('returns an empty outcome when no medicines were mentioned', () => {
    expect(verifyMedicines([], 'en')).toEqual({ evidence: [], actions: [], ledger: [] })
  })

  it('writes warnings in Hindi when asked', () => {
    const outcome = verifyMedicines(['Viagra', 'Sorbitrate'], 'hi')
    expect(outcome.evidence[0]?.summary).toContain('ब्लड प्रेशर')
  })
})

describe('findCatalogEntry', () => {
  it('matches a brand with a strength and ignores case', () => {
    expect(findCatalogEntry('DOLO 650mg')?.ingredients).toEqual(['paracetamol'])
    expect(findCatalogEntry('Unknownium')).toBeUndefined()
  })
})
