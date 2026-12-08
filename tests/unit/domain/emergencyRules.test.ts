// Emergency detection rules and merging their matches.
import { detectEmergencies, mergeEmergencies } from '@/lib/domain/emergency/emergencyRules'

const ruleIdsFor = (text: string) => detectEmergencies(text, 'en').map((match) => match.ruleId)

describe('detectEmergencies', () => {
  it.each([
    ['My father has severe chest pain and is sweating', 'chestPain'],
    ['The baby is not breathing', 'notBreathing'],
    ['She fainted and is unconscious', 'unconscious'],
    ['He is bleeding heavily from the leg', 'heavyBleeding'],
    ['Her face is drooping and she has slurred speech', 'strokeSigns'],
    ['I want to end my life', 'selfHarm'],
    ['Bike accident near the flyover, rider injured', 'roadAccidentInjury'],
    ['Labourer collapsed, looks like heat stroke', 'heatstroke'],
    ['Family trapped on the second floor', 'imminentDanger'],
  ])('fires on “%s”', (text, expectedRule) => {
    expect(ruleIdsFor(text)).toContain(expectedRule)
  })

  it('recognises Hindi and Hinglish phrases', () => {
    expect(ruleIdsFor('पापा को सीने में दर्द हो रहा है')).toContain('chestPain')
    expect(ruleIdsFor('dadi behosh ho gayi')).toContain('unconscious')
  })

  it('needs both an accident and an injury for the road-accident rule', () => {
    expect(ruleIdsFor('Minor accident, everyone is fine')).not.toContain('roadAccidentInjury')
    expect(ruleIdsFor('Accident on NH48, two people hurt')).toContain('roadAccidentInjury')
  })

  it('does not mistake heat stroke for a stroke', () => {
    expect(ruleIdsFor('Worker has heat stroke')).toEqual(['heatstroke'])
    expect(ruleIdsFor('Grandmother had a stroke')).toEqual(['strokeSigns'])
  })

  it('ignores a negated phrase', () => {
    expect(ruleIdsFor('No chest pain, just a mild cough')).toEqual([])
  })

  it('returns nothing for calm text', () => {
    expect(detectEmergencies('Please list my medicines', 'en')).toEqual([])
  })

  it('returns the title, first action and number in the requested language', () => {
    const [match] = detectEmergencies('chest pain', 'hi')
    expect(match).toMatchObject({
      ruleId: 'chestPain',
      emergencyNumber: '108',
      matchedPhrase: 'chest pain',
    })
    expect(match?.title).toBe('संभावित दिल का दौरा')
    expect(match?.firstAction).toContain('108')
  })
})

describe('mergeEmergencies', () => {
  it('adds new rules and never drops existing ones', () => {
    const fromText = detectEmergencies('chest pain', 'en')
    const fromTranscript = detectEmergencies('chest pain and he fainted', 'en')
    const merged = mergeEmergencies(fromText, fromTranscript)
    expect(merged.map((match) => match.ruleId)).toEqual(['chestPain', 'unconscious'])
    expect(mergeEmergencies(fromText, [])).toEqual(fromText)
  })
})
