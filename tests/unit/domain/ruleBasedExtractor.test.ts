// Keyword extraction used when AI is unavailable.
import { extractFactsWithRules } from '@/lib/domain/extraction/ruleBasedExtractor'

describe('extractFactsWithRules', () => {
  it('finds medicines with their strengths as exact substrings', () => {
    const text = 'Taking Dolo 650 twice and Ecosprin 75 mg daily, also warfarin.'
    const facts = extractFactsWithRules(text)
    expect(facts.medicines).toEqual(
      expect.arrayContaining(['Dolo 650', 'Ecosprin 75 mg', 'warfarin']),
    )
    for (const medicine of facts.medicines) expect(text).toContain(medicine)
  })

  it('finds symptoms and conditions in English and Hindi', () => {
    const facts = extractFactsWithRules('Fever and cough since Monday. मधुमेह है और चक्कर आ रहे हैं।')
    expect(facts.symptoms).toEqual(expect.arrayContaining(['Fever', 'cough', 'चक्कर']))
    expect(facts.conditions).toEqual(['मधुमेह'])
  })

  it('does not report a keyword twice when a longer match already covers it', () => {
    const facts = extractFactsWithRules('Severe chest pain')
    expect(facts.symptoms).toEqual(['chest pain'])
  })

  it('detects civic events and capitalised places', () => {
    const facts = extractFactsWithRules(
      'Heavy rain and flooding near Andheri Station, traffic jam at Sion',
    )
    expect(facts.civicEvents).toEqual(expect.arrayContaining(['flood', 'traffic']))
    expect(facts.places).toEqual(['Andheri Station', 'Sion'])
  })

  it('extracts claim sentences only when the text looks like a rumour', () => {
    const rumour = extractFactsWithRules(
      'Got this WhatsApp forward. It says onion juice cures dengue! Stay safe.',
    )
    expect(rumour.civicEvents).toContain('rumour')
    expect(rumour.claims).toEqual([
      'Got this WhatsApp forward.',
      'It says onion juice cures dengue!',
    ])
    expect(extractFactsWithRules('He says his head hurts').claims).toEqual([])
  })

  it('summarises the text with collapsed whitespace', () => {
    expect(extractFactsWithRules('  a\n\n b  ').summary).toBe('a b')
  })
})

describe('words that only look like a rumour or a traffic jam', () => {
  it.each([
    'Dadi has viral fever since 2 days',
    'He is bending forward with chest pain',
    'Looking forward to your advice, my father has diabetes',
    'James from Jamnagar has a cough',
    'She ate jamun and is vomiting',
    'जामुन खाने के बाद उल्टी हो रही है',
  ])('reports no civic event for "%s"', (text) => {
    expect(extractFactsWithRules(text).civicEvents).toEqual([])
  })

  it.each([
    ['traffic', 'traffic jammed near Sion'],
    ['traffic', 'हाईवे पर लंबा जाम है'],
    ['rumour', 'This message is going viral, is it true?'],
    ['rumour', 'Got this forwarded to me about the water supply'],
    ['rumour', 'Forward: drinking kerosene cures fever'],
  ])('still reports %s for "%s"', (event, text) => {
    expect(extractFactsWithRules(text).civicEvents).toContain(event)
  })
})
