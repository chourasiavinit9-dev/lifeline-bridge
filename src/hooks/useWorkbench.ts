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

/** A plain function: it runs on a tap, so there is nothing to memoise. */
function buildExampleApplier(
  setText: (text: string) => void,
  media: Media,
  geolocation: Geolocation,
) {
  return (example: ExampleInput) => {
    void import('@/lib/constants/exampleTexts').then(({ EXAMPLE_TEXTS }) =>
      setText(EXAMPLE_TEXTS[example.id]),
    )
    media.clearVoiceNote()
    if (example.inputType === 'photo') void media.attachExamplePhoto()
    else media.clearPhoto()
    if (example.location) geolocation.setExampleLocation(example.location)
    else geolocation.dropExampleLocation()
  }
}

/** Typing or dictating is the person's own input, so an example's demo location no longer applies. */
function useOwnText(dropExampleLocation: () => void) {
  const [text, setExampleText] = useState('')
  const typeText = useCallback(
    (value: string) => {
      dropExampleLocation()
      setExampleText(value)
    },
    [dropExampleLocation],
  )
  const appendTranscript = useCallback(
    (phrase: string) => {
      dropExampleLocation()
      setExampleText((current) => (current ? `${current} ${phrase}` : phrase))
    },
    [dropExampleLocation],
  )
  return { text, setExampleText, typeText, appendTranscript }
}

/** The same rule for the person's own photo or voice note. */
function withOwnFiles(media: Media, dropExampleLocation: () => void): Media {
  const attachOwn = (attach: (file: File) => Promise<void>) => (file: File) => {
    dropExampleLocation()
    return attach(file)
  }
  return {
    ...media,
    attachPhoto: attachOwn(media.attachPhoto),
    attachVoiceNote: attachOwn(media.attachVoiceNote),
  }
}

/** Everything the page needs: input state, actions and the bridge result. */
export function useWorkbench(language: Language) {
  const bridge = useBridge()
  const media = useMediaAttachments()
  const geolocation = useGeolocation()
  const input = useOwnText(geolocation.dropExampleLocation)
  const { text } = input
  const dictation = useDictation(language, input.appendTranscript)
  const applyExample = buildExampleApplier(input.setExampleText, media, geolocation)
  const { submit: submitBridge } = bridge
  const submit = useCallback(
    () => void submitBridge(buildSubmission(text, language, media, geolocation)),
    [submitBridge, text, language, media, geolocation],
  )
  const inputs = {
    text,
    setText: input.typeText,
    dictation,
    media: withOwnFiles(media, geolocation.dropExampleLocation),
    geolocation,
  }
  return { ...inputs, applyExample, submit, bridgeState: bridge.state }
}

export type Workbench = ReturnType<typeof useWorkbench>
