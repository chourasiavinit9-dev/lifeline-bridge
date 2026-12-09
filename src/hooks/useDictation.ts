'use client'
// Voice dictation with the Web Speech API (English or Hindi); isListening mirrors the real microphone state.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useBrowserFeature } from '@/hooks/useBrowserFeature'
import { SPEECH_LOCALES } from '@/lib/i18n/dictionary'
import type { Language } from '@/lib/types/bridgeTypes'

function getRecognitionConstructor(): (new () => BrowserSpeechRecognition) | undefined {
  return window.SpeechRecognition ?? window.webkitSpeechRecognition
}

const detectDictation = () => Boolean(getRecognitionConstructor())

function readFinalTranscript(event: SpeechRecognitionEvent): string {
  return Array.from(event.results)
    .slice(event.resultIndex)
    .filter((speechResult) => speechResult.isFinal)
    .map((speechResult) => speechResult[0]?.transcript ?? '')
    .join(' ')
    .trim()
}

/** Why dictation stopped on its own, so the person is told what to try next. */
export type DictationFailure = 'blocked' | 'noSpeech' | 'noMicrophone' | 'offline' | 'failed'

const FAILURES_BY_ERROR: Readonly<Partial<Record<string, DictationFailure>>> = {
  'not-allowed': 'blocked',
  'service-not-allowed': 'blocked',
  'no-speech': 'noSpeech',
  'audio-capture': 'noMicrophone',
  network: 'offline',
}

interface RecognitionHandlers {
  onPhrase: (phrase: string) => void
  onFinished: () => void
  onFailure: (failure: DictationFailure) => void
}

function createRecognition(
  Recognition: new () => BrowserSpeechRecognition,
  language: Language,
  handlers: RecognitionHandlers,
) {
  const recognition = new Recognition()
  recognition.lang = SPEECH_LOCALES[language]
  recognition.continuous = true
  recognition.interimResults = false
  recognition.onresult = (event) => {
    const phrase = readFinalTranscript(event)
    if (phrase) handlers.onPhrase(phrase)
  }
  recognition.onend = handlers.onFinished
  recognition.onerror = (event) => {
    handlers.onFailure(FAILURES_BY_ERROR[event.error] ?? 'failed')
    handlers.onFinished()
  }
  return recognition
}

/** onTranscript receives each finished phrase; isSupported lets the button hide where dictation is missing. */
export function useDictation(language: Language, onTranscript: (phrase: string) => void) {
  const isSupported = useBrowserFeature(detectDictation)
  const [isListening, setIsListening] = useState(false)
  const [failure, setFailure] = useState<DictationFailure | undefined>()
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null)

  const stop = useCallback(() => recognitionRef.current?.stop(), [])
  const start = useCallback(() => {
    const Recognition = getRecognitionConstructor()
    if (!Recognition) return
    const recognition = createRecognition(Recognition, language, {
      onPhrase: onTranscript,
      onFinished: () => setIsListening(false),
      onFailure: setFailure,
    })
    recognitionRef.current = recognition
    setFailure(undefined)
    recognition.start()
    setIsListening(true)
  }, [language, onTranscript])

  useEffect(() => () => recognitionRef.current?.stop(), [])
  return { isSupported, isListening, failure, start, stop }
}
