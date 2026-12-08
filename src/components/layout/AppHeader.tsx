'use client'
// Header: small wordmark, pill navigation to page sections, and the language and animation controls.
import { LanguageToggle } from '@/components/layout/LanguageToggle'
import { MotionToggle } from '@/components/layout/MotionToggle'
import { useLanguage } from '@/hooks/useLanguage'
import type { DictionaryKey } from '@/lib/i18n/dictionary'

const NAV_ITEMS: readonly { href: string; labelKey: DictionaryKey }[] = [
  { href: '#bridge', labelKey: 'navBridge' },
  { href: '#examples', labelKey: 'navExamples' },
  { href: '#how-it-works', labelKey: 'navHowItWorks' },
  { href: '#safety', labelKey: 'navSafety' },
]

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
      <div className="app-header__controls">
        <LanguageToggle />
        <MotionToggle />
      </div>
    </header>
  )
}
