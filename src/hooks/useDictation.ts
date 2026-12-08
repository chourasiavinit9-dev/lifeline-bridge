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

interface RecognitionHandlers {
  onPhrase: (phrase: string) => void
  onFinished: () => void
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
  recognition.onerror = handlers.onFinished
  return recognition
}

/** onTranscript receives each finished phrase; isSupported lets the button hide where dictation is missing. */
export function useDictation(language: Language, onTranscript: (phrase: string) => void) {
  const isSupported = useBrowserFeature(detectDictation)
  const [isListening, setIsListening] = useState(false)
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null)

  const stop = useCallback(() => recognitionRef.current?.stop(), [])
  const start = useCallback(() => {
    const Recognition = getRecognitionConstructor()
    if (!Recognition) return
    const recognition = createRecognition(Recognition, language, {
      onPhrase: onTranscript,
      onFinished: () => setIsListening(false),
    })
    recognitionRef.current = recognition
    recognition.start()
    setIsListening(true)
  }, [language, onTranscript])

  useEffect(() => () => recognitionRef.current?.stop(), [])
  return { isSupported, isListening, start, stop }
}
