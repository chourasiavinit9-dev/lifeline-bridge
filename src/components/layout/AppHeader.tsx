'use client'
// Header: small wordmark, pill navigation to page sections and the EN / हिन्दी segmented language toggle.
import { useLanguage } from '@/hooks/useLanguage'
import type { DictionaryKey } from '@/lib/i18n/dictionary'
import type { Language } from '@/lib/types/bridgeTypes'

const NAV_ITEMS: readonly { href: string; labelKey: DictionaryKey }[] = [
  { href: '#bridge', labelKey: 'navBridge' },
  { href: '#examples', labelKey: 'navExamples' },
  { href: '#how-it-works', labelKey: 'navHowItWorks' },
  { href: '#safety', labelKey: 'navSafety' },
]

const LANGUAGE_OPTIONS: readonly { value: Language; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'hi', label: 'हिन्दी' },
]

function LanguageToggle() {
  const { language, setLanguage, t } = useLanguage()
  return (
    <div className="segmented" role="group" aria-label={t('languageToggleLabel')}>
      {LANGUAGE_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          className="segmented__option"
          aria-pressed={language === option.value}
          onClick={() => setLanguage(option.value)}
          lang={option.value}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function AppHeader() {
  const { t } = useLanguage()
  return (
    <header className="app-header">
      <a className="app-header__brand" href="#bridge">
        {t('appName')}
      </a>
      <nav aria-label={t('primaryNavLabel')}>
        <ul className="pill-nav">
          {NAV_ITEMS.map((navItem) => (
            <li key={navItem.href}>
              <a className="pill pill--ghost" href={navItem.href}>
                {t(navItem.labelKey)}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <LanguageToggle />
    </header>
  )
}
