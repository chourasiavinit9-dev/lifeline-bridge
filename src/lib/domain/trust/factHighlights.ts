// "Messy to structured": finds each extracted fact in the original text by exact (case-insensitive) substring.
import type { BridgePlan, Evidence, ExtractedFacts } from '@/lib/types/bridgeTypes'

type FactKind = 'medicine' | 'symptom' | 'condition' | 'place' | 'claim'

export interface HighlightedFact {
  id: string
  kind: FactKind
  value: string
}

export type TextSegment =
  { kind: 'plain'; text: string } | { kind: 'fact'; text: string; fact: HighlightedFact }

interface FactMatch {
  start: number
  end: number
  fact: HighlightedFact
}

const FACT_SOURCES: readonly { kind: FactKind; read: (facts: ExtractedFacts) => string[] }[] = [
  { kind: 'medicine', read: (facts) => facts.medicines },
  { kind: 'symptom', read: (facts) => facts.symptoms },
  { kind: 'condition', read: (facts) => facts.conditions },
  { kind: 'place', read: (facts) => facts.places },
  { kind: 'claim', read: (facts) => facts.claims },
]

/** Every fact as a typed item, longest value first so longer phrases win overlaps. */
export function listFacts(facts: ExtractedFacts): HighlightedFact[] {
  const all = FACT_SOURCES.flatMap(({ kind, read }) =>
    read(facts).map((value, index) => ({ id: `${kind}-${index}`, kind, value })),
  )
  return all
    .filter((fact) => fact.value.trim().length > 0)
    .sort((left, right) => right.value.length - left.value.length)
}

function overlaps(match: FactMatch, taken: FactMatch[]): boolean {
  return taken.some((existing) => match.start < existing.end && existing.start < match.end)
}

function findMatches(sourceText: string, facts: HighlightedFact[]): FactMatch[] {
  const lowerText = sourceText.toLowerCase()
  const taken: FactMatch[] = []
  for (const fact of facts) {
    const start = lowerText.indexOf(fact.value.toLowerCase())
    const candidate = { start, end: start + fact.value.length, fact }
    if (start >= 0 && !overlaps(candidate, taken)) taken.push(candidate)
  }
  return taken.sort((left, right) => left.start - right.start)
}

/** Splits the source text into plain and fact segments; facts not found verbatim are simply not highlighted. */
export function buildHighlightSegments(sourceText: string, facts: ExtractedFacts): TextSegment[] {
  const segments: TextSegment[] = []
  let cursor = 0
  for (const match of findMatches(sourceText, listFacts(facts))) {
    if (match.start > cursor)
      segments.push({ kind: 'plain', text: sourceText.slice(cursor, match.start) })
    segments.push({
      kind: 'fact',
      text: sourceText.slice(match.start, match.end),
      fact: match.fact,
    })
    cursor = match.end
  }
  if (cursor < sourceText.length) segments.push({ kind: 'plain', text: sourceText.slice(cursor) })
  return segments
}

/** Evidence whose summary mentions the fact: shows where the fact went and how it was checked. */
export function findFactEvidence(fact: HighlightedFact, plan: BridgePlan): Evidence[] {
  const needle = fact.value.toLowerCase()
  return plan.evidence.filter((evidenceItem) => evidenceItem.summary.toLowerCase().includes(needle))
}
