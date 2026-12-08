'use client'
// Catches a crash while showing a plan (or loading its code) and puts the emergency call buttons in its place.
import { Component, type ReactNode } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import { EMERGENCY_NUMBERS } from '@/lib/constants/emergencyNumbers'

function CrashFallback() {
  const { t } = useLanguage()
  return (
    <div role="alert" className="alert-card surface-ink">
      <p>{t('resultCrashed')}</p>
      <div className="pill-row">
        <a className="pill pill--call" href={`tel:${EMERGENCY_NUMBERS.allEmergencies}`}>
          {t('call112')}
        </a>
        <a className="pill pill--call-white" href={`tel:${EMERGENCY_NUMBERS.ambulance}`}>
          {t('callAmbulance')}
        </a>
      </div>
    </div>
  )
}

/** React only offers error boundaries as classes. It resets when the next request unmounts it. */
export class ResultErrorBoundary extends Component<
  Readonly<{ children: ReactNode }>,
  { hasFailed: boolean }
> {
  override state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  override render() {
    return this.state.hasFailed ? <CrashFallback /> : this.props.children
  }
}
