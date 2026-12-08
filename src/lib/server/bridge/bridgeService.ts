// Runs one bridge request top to bottom: sanitise, emergency rules, extraction, rules again, verification, plan.
import 'server-only'
import { detectEmergencies, mergeEmergencies } from '@/lib/domain/emergency/emergencyRules'
import { buildPlan } from '@/lib/domain/plan/planBuilder'
import type { BridgeRequest } from '@/lib/schemas/requestSchemas'
import { runExtractionStage, type ExtractionStageResult } from '@/lib/server/bridge/extractionStage'
import type { ExtractionRequest } from '@/lib/server/gemini/extractionPrompt'
import { attachHandoffs } from '@/lib/server/handoff/handoffBuilder'
import { detectPromptInjection, sanitizeUserText } from '@/lib/server/gemini/promptSafety'
import {
  validateMedia,
  type MediaKind,
  type ValidatedMedia,
} from '@/lib/server/media/mediaValidation'
import { runVerification } from '@/lib/server/verification/domainAdapters'
import type { BridgePlan, EmergencyMatch } from '@/lib/types/bridgeTypes'

export type BridgeOutcome = { kind: 'plan'; plan: BridgePlan } | { kind: 'mediaRejected' }

type MediaOutcome = { kind: 'ok'; media?: ValidatedMedia } | { kind: 'rejected' }

function validateOptionalMedia(
  upload: { base64: string } | undefined,
  kind: MediaKind,
): MediaOutcome {
  if (!upload) return { kind: 'ok' }
  const outcome = validateMedia(upload.base64, kind)
  return outcome.kind === 'ok' ? { kind: 'ok', media: outcome.media } : { kind: 'rejected' }
}

function prepareExtractionRequest(request: BridgeRequest): ExtractionRequest | null {
  const image = validateOptionalMedia(request.image, 'image')
  const audio = validateOptionalMedia(request.audio, 'audio')
  if (image.kind === 'rejected' || audio.kind === 'rejected') return null
  const text = sanitizeUserText(request.text)
  return {
    text,
    language: request.language,
    ...(image.media && { image: image.media }),
    ...(audio.media && { audio: audio.media }),
  }
}

interface PlanAssembly {
  request: BridgeRequest
  extractionRequest: ExtractionRequest
  extraction: ExtractionStageResult
  emergencies: EmergencyMatch[]
}

async function verifyAndBuildPlan({
  request,
  extractionRequest,
  extraction,
  emergencies,
}: PlanAssembly) {
  const { text, language } = extractionRequest
  const location = request.location
  const verification = await runVerification(extraction.facts, {
    language,
    ...(location && { location }),
  })
  const { mode, confidence, ledger } = extraction
  return buildPlan({
    language,
    sourceText: [text, extraction.mediaText].filter(Boolean).join('\n\n'),
    facts: extraction.facts,
    emergencies,
    domains: verification.domains,
    verification: verification.outcome,
    extraction: { mode, confidence, ledger },
    isInjectionSuspected: detectPromptInjection(text) || extraction.isInjectionFlaggedByModel,
    isFromCache: extraction.isFromCache,
  })
}

/**
 * What Gemini read or heard, plus the symptoms and summary it extracted: a voice note saying "not breathing"
 * must fire the rule even if the model filed the words under facts instead of mediaText. Claims are left out,
 * so a debunked rumour about a symptom cannot raise an emergency.
 */
function buildAiReadText(extraction: ExtractionStageResult): string {
  return [extraction.mediaText, ...extraction.facts.symptoms, extraction.facts.summary].join('\n')
}

/**
 * Emergency rules run on the typed text before any AI call, and again on what Gemini read, heard and
 * extracted; the second pass can only add emergencies, never remove them.
 */
export async function runBridge(request: BridgeRequest): Promise<BridgeOutcome> {
  const extractionRequest = prepareExtractionRequest(request)
  if (!extractionRequest) return { kind: 'mediaRejected' }
  const { text, language } = extractionRequest
  const textEmergencies = detectEmergencies(text, language)
  const extraction = await runExtractionStage(extractionRequest)
  const aiEmergencies = detectEmergencies(buildAiReadText(extraction), language)
  const emergencies = mergeEmergencies(textEmergencies, aiEmergencies)
  const plan = await verifyAndBuildPlan({ request, extractionRequest, extraction, emergencies })
  return { kind: 'plan', plan: attachHandoffs(plan, request.location) }
}
