// The typed interface dictionary: English is bundled, Hindi loads on demand, no translation API.
import { DICTIONARY_EN, type DictionaryKey } from '@/lib/i18n/dictionaryEn'
import type { Language } from '@/lib/types/bridgeTypes'

export type { DictionaryKey }

export type Dictionary = Record<DictionaryKey, string>

/** English is the first-paint language, so only it ships in the first-load bundle. */
export const ENGLISH_DICTIONARY: Dictionary = DICTIONARY_EN

/** Loads the dictionary for a language; Hindi is fetched as its own chunk the first time it is needed. */
export async function loadDictionary(language: Language): Promise<Dictionary> {
  if (language === 'en') return ENGLISH_DICTIONARY
  const { DICTIONARY_HI } = await import('@/lib/i18n/dictionaryHi')
  return DICTIONARY_HI
}

/** Speech and dictation locale for each interface language. */
export const SPEECH_LOCALES: Record<Language, string> = { en: 'en-IN', hi: 'hi-IN' }
