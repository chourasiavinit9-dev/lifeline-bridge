'use client'
// Interface language state (English/Hindi): the provider, the useLanguage hook and the t() lookup.
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import {
  getLanguageSnapshot,
  getServerLanguageSnapshot,
  setStoredLanguage,
  subscribeToLanguage,
} from '@/lib/client/languageStore'
import { DICTIONARIES, type DictionaryKey } from '@/lib/i18n/dictionary'
import { fillPlaceholders } from '@/lib/i18n/localizedText'
import type { Language } from '@/lib/types/bridgeTypes'

interface LanguageContextValue {
  language: Language
  setLanguage: (language: Language) => void
  t: (key: DictionaryKey, values?: Record<string, string | number>) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

/** Provides the language to every component and keeps <html lang> in sync for screen readers. */
export function LanguageProvider({ children }: Readonly<{ children: ReactNode }>) {
  const language = useSyncExternalStore(
    subscribeToLanguage,
    getLanguageSnapshot,
    getServerLanguageSnapshot,
  )
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  const value = useMemo(
    () => ({
      language,
      setLanguage: setStoredLanguage,
      t: (key: DictionaryKey, values?: Record<string, string | number>) =>
        fillPlaceholders(DICTIONARIES[language][key], values),
    }),
    [language],
  )
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

/** Reads the current language and dictionary; must be used inside LanguageProvider. */
export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider')
  return context
}
