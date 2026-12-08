'use client'
// Composes the input-side hooks (text, dictation, media, location, examples) behind one object for the workbench.
import { useCallback, useState } from 'react'
import { useBridge, type BridgeSubmission } from '@/hooks/useBridge'
import { useDictation } from '@/hooks/useDictation'
import { useGeolocation } from '@/hooks/useGeolocation'
import { useMediaAttachments } from '@/hooks/useMediaAttachments'
import type { ExampleInput } from '@/lib/constants/examples'
import type { Language } from '@/lib/types/bridgeTypes'

type Media = ReturnType<typeof useMediaAttachments>
type Geolocation = ReturnType<typeof useGeolocation>

function buildSubmission(
  text: string,
  language: Language,
  media: Media,
  geolocation: Geolocation,
): BridgeSubmission {
  const { photo, voiceNote } = media
  const location = geolocation.coordinates
  return {
    text,
    language,
    ...(location && { location }),
    ...(photo && { imageBase64: photo.base64 }),
    ...(voiceNote && { audioBase64: voiceNote.base64 }),
  }
}

function useExampleApplier(
  setText: (text: string) => void,
  media: Media,
  geolocation: Geolocation,
) {
  const { attachExamplePhoto, clearPhoto, clearVoiceNote } = media
  const { setManualLocation } = geolocation
  return useCallback(
    (example: ExampleInput) => {
      void import('@/lib/constants/exampleTexts').then(({ EXAMPLE_TEXTS }) =>
        setText(EXAMPLE_TEXTS[example.id]),
      )
      clearVoiceNote()
      if (example.inputType === 'photo') void attachExamplePhoto()
      else clearPhoto()
      if (example.location) setManualLocation(example.location)
    },
    [attachExamplePhoto, clearPhoto, clearVoiceNote, setManualLocation, setText],
  )
}

function useSituationText() {
  const [text, setText] = useState('')
  const appendTranscript = useCallback(
    (phrase: string) => setText((current) => (current ? `${current} ${phrase}` : phrase)),
    [],
  )
  return { text, setText, appendTranscript }
}

/** Everything the page needs: input state, actions and the bridge result. */
export function useWorkbench(language: Language) {
  const { text, setText, appendTranscript } = useSituationText()
  const bridge = useBridge()
  const media = useMediaAttachments()
  const geolocation = useGeolocation()
  const dictation = useDictation(language, appendTranscript)
  const applyExample = useExampleApplier(setText, media, geolocation)
  const { submit: submitBridge } = bridge
  const submit = useCallback(
    () => void submitBridge(buildSubmission(text, language, media, geolocation)),
    [submitBridge, text, language, media, geolocation],
  )
  const inputs = { text, setText, dictation, media, geolocation }
  return { ...inputs, applyExample, submit, bridgeState: bridge.state }
}

export type Workbench = ReturnType<typeof useWorkbench>
