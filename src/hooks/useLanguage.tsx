'use client'
// Interface language state (English/Hindi): the provider, the useLanguage hook and the t() lookup.
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import {
  getLanguageSnapshot,
  getServerLanguageSnapshot,
  setStoredLanguage,
  subscribeToLanguage,
} from '@/lib/client/languageStore'
import {
  ENGLISH_DICTIONARY,
  loadDictionary,
  type Dictionary,
  type DictionaryKey,
} from '@/lib/i18n/dictionary'
import { fillPlaceholders } from '@/lib/i18n/localizedText'
import type { Language } from '@/lib/types/bridgeTypes'

interface LanguageContextValue {
  language: Language
  setLanguage: (language: Language) => void
  t: (key: DictionaryKey, values?: Record<string, string | number>) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

interface LoadedDictionary {
  language: Language
  dictionary: Dictionary
}

/** Shows English until the chosen language's dictionary has loaded; <html lang> follows the text on screen. */
function useLoadedDictionary(language: Language): LoadedDictionary {
  const [loaded, setLoaded] = useState<LoadedDictionary>({
    language: 'en',
    dictionary: ENGLISH_DICTIONARY,
  })
  useEffect(() => {
    let isCurrent = true
    void loadDictionary(language).then((dictionary) => {
      if (isCurrent) setLoaded({ language, dictionary })
    })
    return () => {
      isCurrent = false
    }
  }, [language])
  useEffect(() => {
    document.documentElement.lang = loaded.language
  }, [loaded.language])
  return loaded
}

/** Provides the language to every component and keeps <html lang> in sync for screen readers. */
export function LanguageProvider({ children }: Readonly<{ children: ReactNode }>) {
  const language = useSyncExternalStore(
    subscribeToLanguage,
    getLanguageSnapshot,
    getServerLanguageSnapshot,
  )
  const { dictionary } = useLoadedDictionary(language)
  const value = useMemo(
    () => ({
      language,
      setLanguage: setStoredLanguage,
      t: (key: DictionaryKey, values?: Record<string, string | number>) =>
        fillPlaceholders(dictionary[key], values),
    }),
    [language, dictionary],
  )
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

/** Reads the current language and dictionary; must be used inside LanguageProvider. */
export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider')
  return context
}
