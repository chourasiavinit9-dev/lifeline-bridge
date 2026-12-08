'use client'
// The ink safety card: general-guidance disclaimer and a Call 112 pill.
import { EMERGENCY_NUMBERS } from '@/lib/constants/emergencyNumbers'
import { useLanguage } from '@/hooks/useLanguage'

export function SafetyCard() {
  const { t } = useLanguage()
  return (
    <section id="safety" className="card card--safety surface-ink" aria-labelledby="safety-title">
      <h2 id="safety-title">{t('safetyTitle')}</h2>
      <p>{t('safetyBody')}</p>
      <a className="pill pill--call" href={`tel:${EMERGENCY_NUMBERS.allEmergencies}`}>
        {t('call112')}
      </a>
    </section>
  )
}
