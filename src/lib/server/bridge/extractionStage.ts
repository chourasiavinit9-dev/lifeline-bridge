// Extraction stage: Gemini when available (merged with rule matches), otherwise rules only, plus its ledger entry.
import 'server-only'
import { extractFactsWithRules } from '@/lib/domain/extraction/ruleBasedExtractor'
import { mergeFacts } from '@/lib/domain/extraction/factMerging'
import { REVIEW_CONFIDENCE_THRESHOLD } from '@/lib/domain/plan/planStatus'
import { pickText } from '@/lib/i18n/localizedText'
import { extractWithGemini, type AiExtractionResult } from '@/lib/server/gemini/aiExtractionService'
import type { ExtractionRequest } from '@/lib/server/gemini/extractionPrompt'
import type { ExtractedFacts, Language, LedgerEntry } from '@/lib/types/bridgeTypes'

export interface ExtractionStageResult {
  mode: 'gemini' | 'rules'
  facts: ExtractedFacts
  mediaText: string
  confidence: number
  isInjectionFlaggedByModel: boolean
  isFromCache: boolean
  ledger: LedgerEntry[]
}

const EXTRACTION_TEXT = {
  gemini: {
    en: 'Gemini ({model}) read the input: confidence {confidence}{cached}',
    hi: 'Gemini ({model}) ने इनपुट पढ़ा: विश्वास {confidence}{cached}',
  },
  cached: { en: ' (cached result)', hi: ' (कैश किया गया परिणाम)' },
  notConfigured: {
    en: 'AI not configured: facts found with curated keyword rules only',
    hi: 'एआई कॉन्फ़िगर नहीं: तथ्य केवल क्यूरेटेड कीवर्ड नियमों से मिले',
  },
  allOverloaded: {
    en: 'AI busy on every model: facts found with curated keyword rules only',
    hi: 'सभी मॉडल व्यस्त: तथ्य केवल क्यूरेटेड कीवर्ड नियमों से मिले',
  },
  fatal: {
    en: 'AI unavailable: facts found with curated keyword rules only',
    hi: 'एआई उपलब्ध नहीं: तथ्य केवल क्यूरेटेड कीवर्ड नियमों से मिले',
  },
}

function buildGeminiStage(
  extracted: Extract<AiExtractionResult, { kind: 'extracted' }>,
  request: ExtractionRequest,
): ExtractionStageResult {
  const { extraction, model, isFromCache } = extracted
  const ruleFacts = extractFactsWithRules(`${request.text}\n${extraction.mediaText}`)
  const cached = isFromCache ? pickText(EXTRACTION_TEXT.cached, request.language) : ''
  const values = { model, confidence: extraction.confidence.toFixed(2), cached }
  const label = pickText(EXTRACTION_TEXT.gemini, request.language, values)
  return {
    mode: 'gemini',
    facts: mergeFacts(extraction.facts, ruleFacts),
    mediaText: extraction.mediaText,
    confidence: extraction.confidence,
    isInjectionFlaggedByModel: extraction.isInjectionAttempt,
    isFromCache,
    ledger: [buildGeminiLedgerEntry(label, extraction.confidence)],
  }
}

function buildGeminiLedgerEntry(label: string, confidence: number): LedgerEntry {
  const outcome = confidence >= REVIEW_CONFIDENCE_THRESHOLD ? 'pass' : 'warning'
  return { stage: 'extraction', label, outcome, source: 'Google Gemini' }
}

function buildRulesStage(
  reason: 'notConfigured' | 'allOverloaded' | 'fatal',
  text: string,
  language: Language,
): ExtractionStageResult {
  const label = pickText(EXTRACTION_TEXT[reason], language)
  return {
    mode: 'rules',
    facts: extractFactsWithRules(text),
    mediaText: '',
    confidence: 0,
    isInjectionFlaggedByModel: false,
    isFromCache: false,
    ledger: [{ stage: 'extraction', label, outcome: 'warning', source: 'LifeLine keyword rules' }],
  }
}

/** Never throws: any AI problem degrades to the rules-only extractor with the reason in the ledger. */
export async function runExtractionStage(
  request: ExtractionRequest,
): Promise<ExtractionStageResult> {
  const aiAttempt = await extractWithGemini(request)
  if (aiAttempt.kind === 'extracted') return buildGeminiStage(aiAttempt, request)
  return buildRulesStage(aiAttempt.reason, request.text, request.language)
}
