// Unions AI-extracted facts with rule-extracted facts so a curated keyword is never lost if the model misses it.
import type { ExtractedFacts } from '@/lib/types/bridgeTypes'

function unionCaseInsensitive(primary: string[], secondary: string[]): string[] {
  const seen = new Set(primary.map((fact) => fact.toLowerCase()))
  const extras = secondary.filter((fact) => {
    const key = fact.toLowerCase()
    const isCovered = seen.has(key) || [...seen].some((existing) => existing.includes(key))
    seen.add(key)
    return !isCovered
  })
  return [...primary, ...extras]
}

/** AI facts come first (they carry the model's wording); rule matches are appended when not already covered. */
export function mergeFacts(aiFacts: ExtractedFacts, ruleFacts: ExtractedFacts): ExtractedFacts {
  return {
    medicines: unionCaseInsensitive(aiFacts.medicines, ruleFacts.medicines),
    symptoms: unionCaseInsensitive(aiFacts.symptoms, ruleFacts.symptoms),
    conditions: unionCaseInsensitive(aiFacts.conditions, ruleFacts.conditions),
    civicEvents: [...new Set([...aiFacts.civicEvents, ...ruleFacts.civicEvents])],
    places: unionCaseInsensitive(aiFacts.places, ruleFacts.places),
    claims: unionCaseInsensitive(aiFacts.claims, ruleFacts.claims),
    summary: aiFacts.summary || ruleFacts.summary,
  }
}
