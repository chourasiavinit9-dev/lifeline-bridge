'use client'
// Info bento cards: "How it works" with numbered steps, the safety note and the decorative voice waveform strip.
import { useLanguage } from '@/hooks/useLanguage'
import type { DictionaryKey } from '@/lib/i18n/dictionary'

const HOW_STEPS: readonly DictionaryKey[] = ['howStep1', 'howStep2', 'howStep3', 'howStep4']
const WAVEFORM_BAR_COUNT = 24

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

export function SafetyCard() {
  const { t } = useLanguage()
  return (
    <section id="safety" className="card card--safety surface-ink" aria-labelledby="safety-title">
      <h2 id="safety-title">{t('safetyTitle')}</h2>
      <p>{t('safetyBody')}</p>
      <a className="pill pill--call" href="tel:112">
        {t('call112')}
      </a>
    </section>
  )
}

/** Decorative bars; they animate only while dictation is really listening. */
export function WaveformStrip({ isActive }: Readonly<{ isActive: boolean }>) {
  return (
    <div
      className={`card card--wave surface-lime${isActive ? ' is-active' : ''}`}
      aria-hidden="true"
    >
      {Array.from({ length: WAVEFORM_BAR_COUNT }, (_, index) => (
        <span key={index} className="wave-bar" />
      ))}
    </div>
  )
}
