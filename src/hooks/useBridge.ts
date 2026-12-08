'use client'
// Submits a situation to /api/bridge and holds the plan, loading state and a translatable error key.
import { useCallback, useState } from 'react'
import { API_ERROR_CODES, HTTP_STATUS } from '@/lib/constants/apiErrors'
import { saveLastPlan } from '@/lib/client/lastPlanStorage'
import { postJson, type PostOutcome } from '@/lib/client/postJson'
import type { DictionaryKey } from '@/lib/i18n/dictionary'
import type { BridgePlan, Coordinates, Language } from '@/lib/types/bridgeTypes'

export interface BridgeSubmission {
  text: string
  language: Language
  location?: Coordinates
  imageBase64?: string
  audioBase64?: string
}

export type BridgeState =
  | { phase: 'idle' }
  | { phase: 'loading' }
  /** Where and in which language the plan was made; later changes must never rewrite a plan on screen. */
  | { phase: 'success'; plan: BridgePlan; language: Language; location?: Coordinates }
  | { phase: 'error'; errorKey: DictionaryKey }

/** Maps any failed outcome to a dictionary key; every message ends with the 112 safety line. */
function toErrorKey(outcome: Exclude<PostOutcome<unknown>, { kind: 'ok' }>): DictionaryKey {
  if (outcome.kind === 'networkError') return 'errorNetwork'
  if (outcome.kind === 'invalidResponse') return 'errorGeneric'
  if (outcome.status === HTTP_STATUS.tooManyRequests) return 'errorRateLimited'
  return outcome.code === API_ERROR_CODES.mediaRejected ? 'errorMediaRejected' : 'errorGeneric'
}

function buildRequestBody(submission: BridgeSubmission) {
  const { text, language, location, imageBase64, audioBase64 } = submission
  return {
    text,
    language,
    ...(location && { location }),
    ...(imageBase64 && { image: { base64: imageBase64 } }),
    ...(audioBase64 && { audio: { base64: audioBase64 } }),
  }
}

/** The single source of plan state; the Zod schema loads on first submit to keep first-load JS small. */
export function useBridge() {
  const [state, setState] = useState<BridgeState>({ phase: 'idle' })
  const submit = useCallback(async (submission: BridgeSubmission) => {
    const hasInput = submission.text.trim() || submission.imageBase64 || submission.audioBase64
    if (!hasInput) {
      setState({ phase: 'error', errorKey: 'errorEmpty' })
      return
    }
    setState({ phase: 'loading' })
    const { bridgePlanSchema } = await import('@/lib/schemas/planSchemas')
    const outcome = await postJson('/api/bridge', buildRequestBody(submission), bridgePlanSchema)
    if (outcome.kind !== 'ok') {
      setState({ phase: 'error', errorKey: toErrorKey(outcome) })
      return
    }
    saveLastPlan(outcome.data)
    const { language, location } = submission
    setState({ phase: 'success', plan: outcome.data, language, location })
  }, [])
  return { state, submit }
}
