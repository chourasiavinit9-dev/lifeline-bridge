'use client'
// The EN / हिन्दी segmented control that switches the interface language.
import { useLanguage } from '@/hooks/useLanguage'
import type { Language } from '@/lib/types/bridgeTypes'

const LANGUAGE_OPTIONS: readonly { value: Language; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'hi', label: 'हिन्दी' },
]

export function LanguageToggle() {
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
