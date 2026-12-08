// External store for the interface language, persisted in localStorage and shared across tabs.
import type { Language } from '@/lib/types/bridgeTypes'

const LANGUAGE_STORAGE_KEY = 'lifeline:language'
const listeners = new Set<() => void>()
let memoryLanguage: Language | null = null

function readStoredLanguage(): Language {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'hi' ? 'hi' : 'en'
  } catch {
    return 'en'
  }
}

/** Current language on the client; memory wins so the toggle works even when storage is blocked. */
export function getLanguageSnapshot(): Language {
  return memoryLanguage ?? readStoredLanguage()
}

/** The server always renders English; the client switches after hydration if Hindi was saved. */
export function getServerLanguageSnapshot(): Language {
  return 'en'
}

export function setStoredLanguage(language: Language): void {
  memoryLanguage = language
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // Blocked storage: the in-memory value still switches the interface for this visit.
  }
  listeners.forEach((listener) => listener())
}

export function subscribeToLanguage(listener: () => void): () => void {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}
