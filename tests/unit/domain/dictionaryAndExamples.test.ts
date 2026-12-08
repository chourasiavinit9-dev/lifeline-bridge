// The English and Hindi dictionaries and the example inputs stay complete.
import { EXAMPLE_INPUTS } from '@/lib/constants/examples'
import { COVERAGE_COUNTS } from '@/lib/constants/appCoverage'
import { DICTIONARY_EN } from '@/lib/i18n/dictionaryEn'
import { DICTIONARY_HI } from '@/lib/i18n/dictionaryHi'

const DICTIONARIES = { en: DICTIONARY_EN, hi: DICTIONARY_HI }

describe('interface dictionary', () => {
  it('has exactly the same keys in English and Hindi, all non-empty', () => {
    const englishKeys = Object.keys(DICTIONARIES.en).sort((left, right) =>
      left.localeCompare(right),
    )
    expect(Object.keys(DICTIONARIES.hi).sort((left, right) => left.localeCompare(right))).toEqual(
      englishKeys,
    )
    for (const language of ['en', 'hi'] as const) {
      for (const value of Object.values(DICTIONARIES[language])) expect(value.trim()).not.toBe('')
    }
  })

  it('really translates the interface (Devanagari in most Hindi strings)', () => {
    const hindiValues = Object.values(DICTIONARIES.hi)
    const devanagariCount = hindiValues.filter((value) => /[ऀ-ॿ]/.test(value)).length
    expect(devanagariCount / hindiValues.length).toBeGreaterThan(0.9)
  })
})

describe('examples', () => {
  it('covers every input type and labels each one from the dictionary', () => {
    expect(new Set(EXAMPLE_INPUTS.map((example) => example.inputType))).toEqual(
      new Set(['text', 'voice', 'photo', 'location']),
    )
    for (const example of EXAMPLE_INPUTS) expect(DICTIONARIES.en[example.labelKey]).toBeTruthy()
  })

  it('reports coverage counts from the real configuration', () => {
    expect(COVERAGE_COUNTS).toEqual({ domains: 2, inputs: 4, sources: 5 })
  })
})
