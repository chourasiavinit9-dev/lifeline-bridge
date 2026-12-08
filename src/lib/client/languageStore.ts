// The interface language preference (English or Hindi), remembered in this browser.
import { createStoredPreference } from '@/lib/client/storedPreference'
import type { Language } from '@/lib/types/bridgeTypes'

const languagePreference = createStoredPreference<Language>('lifeline:language', (stored) =>
  stored === 'hi' ? 'hi' : 'en',
)

export const getLanguageSnapshot = languagePreference.getSnapshot
export const setStoredLanguage = languagePreference.set
export const subscribeToLanguage = languagePreference.subscribe

/** The server always renders English; the client switches after hydration if Hindi was saved. */
export function getServerLanguageSnapshot(): Language {
  return 'en'
}
