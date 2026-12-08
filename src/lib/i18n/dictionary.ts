// The typed interface dictionary: one lookup for both languages, no translation API.
import { DICTIONARY_EN, type DictionaryKey } from '@/lib/i18n/dictionaryEn'
import { DICTIONARY_HI } from '@/lib/i18n/dictionaryHi'
import type { Language } from '@/lib/types/bridgeTypes'

export type { DictionaryKey }

export const DICTIONARIES: Record<Language, Record<DictionaryKey, string>> = {
  en: DICTIONARY_EN,
  hi: DICTIONARY_HI,
}

/** Speech and dictation locale for each interface language. */
export const SPEECH_LOCALES: Record<Language, string> = { en: 'en-IN', hi: 'hi-IN' }
