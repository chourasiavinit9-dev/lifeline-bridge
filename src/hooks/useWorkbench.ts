'use client'
// Composes the input-side hooks (text, dictation, media, location, examples) behind one object for the workbench.
import { useCallback, useEffect, useRef, useState } from 'react'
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
  trackLoading: (loading: Promise<unknown>) => void,
) {
  return (example: ExampleInput) => {
    const textLoading = import('@/lib/constants/exampleTexts').then(({ EXAMPLE_TEXTS }) =>
      setText(EXAMPLE_TEXTS[example.id]),
    )
    media.clearVoiceNote()
    const isPhotoExample = example.inputType === 'photo'
    if (!isPhotoExample) media.clearPhoto()
    trackLoading(Promise.all([textLoading, isPhotoExample && media.attachExamplePhoto()]))
    if (example.location) geolocation.setExampleLocation(example.location)
    else geolocation.dropExampleLocation()
  }
}

/** An example's text and photo load lazily; isLoading stays true until every one has settled. */
function useExampleLoading() {
  const [pendingCount, setPendingCount] = useState(0)
  const trackLoading = useCallback((loading: Promise<unknown>) => {
    setPendingCount((count) => count + 1)
    const settle = () => setPendingCount((count) => count - 1)
    void loading.then(settle, settle)
  }, [])
  return { isLoading: pendingCount > 0, trackLoading }
}

/** A press of Bridge it while an example is still loading waits for it, so the plan includes the photo. */
function useSubmitWhenReady(isReady: boolean, submitNow: () => void) {
  const isQueuedRef = useRef(false)
  useEffect(() => {
    if (!isReady || !isQueuedRef.current) return
    isQueuedRef.current = false
    submitNow()
  }, [isReady, submitNow])
  return useCallback(() => {
    if (isReady) submitNow()
    else isQueuedRef.current = true
  }, [isReady, submitNow])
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

interface ExampleSubmitInputs {
  language: Language
  input: ReturnType<typeof useOwnText>
  media: Media
  geolocation: Geolocation
  bridge: ReturnType<typeof useBridge>
}

/** Examples and the Bridge it press live together, because a press may have to wait for an example to load. */
function useExamplesAndSubmit(inputs: ExampleSubmitInputs) {
  const { input, language, media, geolocation } = inputs
  const { text } = input
  const submitBridge = inputs.bridge.submit
  const example = useExampleLoading()
  const applyExample = buildExampleApplier(
    input.setExampleText,
    media,
    geolocation,
    example.trackLoading,
  )
  const submitNow = useCallback(
    () => void submitBridge(buildSubmission(text, language, media, geolocation)),
    [submitBridge, text, language, media, geolocation],
  )
  return { applyExample, submit: useSubmitWhenReady(!example.isLoading, submitNow) }
}

/** Everything the page needs: input state, actions and the bridge result. */
export function useWorkbench(language: Language) {
  const bridge = useBridge()
  const media = useMediaAttachments()
  const geolocation = useGeolocation()
  const input = useOwnText(geolocation.dropExampleLocation)
  const dictation = useDictation(language, input.appendTranscript)
  const actions = useExamplesAndSubmit({ language, input, media, geolocation, bridge })
  const inputs = {
    text: input.text,
    setText: input.typeText,
    dictation,
    media: withOwnFiles(media, geolocation.dropExampleLocation),
    geolocation,
  }
  const isBusy = bridge.state.phase === 'loading'
  return { ...inputs, ...actions, isBusy, bridgeState: bridge.state }
}

export type Workbench = ReturnType<typeof useWorkbench>
