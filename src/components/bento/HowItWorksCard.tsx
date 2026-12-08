'use client'
// "How it works": the four pipeline steps as a numbered list.
import { useLanguage } from '@/hooks/useLanguage'
import type { DictionaryKey } from '@/lib/i18n/dictionary'

const HOW_STEPS: readonly DictionaryKey[] = ['howStep1', 'howStep2', 'howStep3', 'howStep4']

export function HowItWorksCard() {
  const { t } = useLanguage()
  return (
    <section id="how-it-works" className="card card--how surface-white" aria-labelledby="how-title">
      <h2 id="how-title">{t('howTitle')}</h2>
      <ol className="numbered-list">
        {HOW_STEPS.map((stepKey) => (
          <li key={stepKey}>{t(stepKey)}</li>
        ))}
      </ol>
    </section>
  )
}
