'use client'
// "Listen": reads plan text aloud with speechSynthesis in English or Hindi; never autoplays.
import { useCallback, useEffect, useState } from 'react'
import { useBrowserFeature } from '@/hooks/useBrowserFeature'
import { SPEECH_LOCALES } from '@/lib/i18n/dictionary'
import type { Language } from '@/lib/types/bridgeTypes'

const detectSpeechSynthesis = () =>
  'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

/** isSupported is false on the server and in browsers without speechSynthesis, so the button stays hidden. */
export function useSpeechReader(language: Language) {
  const isSupported = useBrowserFeature(detectSpeechSynthesis)
  const [isSpeaking, setIsSpeaking] = useState(false)

  const stop = useCallback(() => {
    window.speechSynthesis.cancel()
    setIsSpeaking(false)
  }, [])

  const speak = useCallback(
    (lines: string[]) => {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(lines.join('. '))
      utterance.lang = SPEECH_LOCALES[language]
      utterance.onend = () => setIsSpeaking(false)
      utterance.onerror = () => setIsSpeaking(false)
      setIsSpeaking(true)
      window.speechSynthesis.speak(utterance)
    },
    [language],
  )

  useEffect(() => () => window.speechSynthesis?.cancel(), [])
  return { isSupported, isSpeaking, speak, stop }
}
