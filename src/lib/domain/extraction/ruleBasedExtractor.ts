// Rules-only fact extraction: finds medicines, symptoms, conditions, civic events, places and claims by keyword.
import {
  CIVIC_EVENT_KEYWORDS,
  CLAIM_CUES,
  CONDITION_KEYWORDS,
  EXACT_KEYWORD_PATTERNS,
  SYMPTOM_KEYWORDS,
} from '@/lib/domain/extraction/extractionKeywords'
import { CIVIC_EVENT_KINDS } from '@/lib/constants/domainVocabulary'
import { ALL_MEDICINE_NAMES } from '@/lib/domain/health/medicineCatalog'
import type { CivicEventKind, ExtractedFacts } from '@/lib/types/bridgeTypes'

const MAX_SUMMARY_CHARACTERS = 200
const MAX_CLAIM_CHARACTERS = 300
const PLACE_PATTERN = /\b(?:near|at|in)\s+([A-Z][\w-]+(?:\s[A-Z][\w-]+)?)/g
/** A medicine name plus an optional strength, e.g. "Dolo 650" or "Ecosprin 75 mg". */
const WORD_ENDING = String.raw`\w*`
const STRENGTH_SUFFIX = String.raw`(?:\s?\d+(?:\.\d+)?(?:\s?(?:mg|mcg|ml))?)?`

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Latin keywords need word boundaries and also match word endings ("flood" finds "Flooding");
 * a medicine keyword takes a strength suffix instead. Devanagari keywords match as plain substrings.
 */
function buildKeywordPattern(keyword: string, suffix?: string): RegExp {
  const exact = EXACT_KEYWORD_PATTERNS[keyword]
  if (exact) return new RegExp(exact, 'i')
  const isLatin = /^[\x20-\x7e]+$/.test(keyword)
  const body = escapeRegExp(keyword) + (suffix ?? WORD_ENDING)
  return new RegExp(isLatin ? `\\b${body}\\b` : escapeRegExp(keyword), 'i')
}

function findKeywords(text: string, keywords: readonly string[], suffix?: string): string[] {
  const found = new Map<string, string>()
  for (const keyword of keywords) {
    const surface = buildKeywordPattern(keyword, suffix).exec(text)?.[0]
    const alreadyCovered = [...found.values()].some((existing) =>
      existing.toLowerCase().includes(keyword),
    )
    if (surface && !alreadyCovered) found.set(keyword, surface)
  }
  return [...found.values()]
}

function findCivicEvents(text: string): CivicEventKind[] {
  return CIVIC_EVENT_KINDS.filter(
    (kind) => findKeywords(text, CIVIC_EVENT_KEYWORDS[kind]).length > 0,
  )
}

function findClaims(text: string): string[] {
  const sentences = text.split(/(?<=[.!?।])\s+|\n+/).map((sentence) => sentence.trim())
  return sentences
    .filter((sentence) => CLAIM_CUES.some((cue) => sentence.toLowerCase().includes(cue)))
    .map((sentence) => sentence.slice(0, MAX_CLAIM_CHARACTERS))
}

/** The pattern's one capture group is required, so each match yields exactly one place name. */
function findPlaces(text: string): string[] {
  return [...new Set([...text.matchAll(PLACE_PATTERN)].flatMap((match) => match.slice(1, 2)))]
}

/** Extracts structured facts using only curated keywords; every fact is an exact substring of the input. */
export function extractFactsWithRules(text: string): ExtractedFacts {
  const civicEvents = findCivicEvents(text)
  return {
    medicines: findKeywords(text, ALL_MEDICINE_NAMES, STRENGTH_SUFFIX),
    symptoms: findKeywords(text, SYMPTOM_KEYWORDS),
    conditions: findKeywords(text, CONDITION_KEYWORDS),
    civicEvents,
    places: findPlaces(text),
    claims: civicEvents.includes('rumour') ? findClaims(text) : [],
    summary: text.trim().replace(/\s+/g, ' ').slice(0, MAX_SUMMARY_CHARACTERS),
  }
}
