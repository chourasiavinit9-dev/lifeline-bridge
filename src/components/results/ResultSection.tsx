'use client'
// Results region: live status pill (role=status) and error alert (role=alert), always present; the plan bento loads lazily.
import dynamic from 'next/dynamic'
import { ResultErrorBoundary } from '@/components/results/ResultErrorBoundary'
import type { BridgeState } from '@/hooks/useBridge'
import { PlanLanguageContext } from '@/hooks/usePlanLanguage'
import { useLanguage } from '@/hooks/useLanguage'

/** The plan cards load only when a plan arrives, keeping them out of first-load JavaScript. */
const PlanBento = dynamic(() =>
  import('@/components/results/PlanBento').then((module) => module.PlanBento),
)

function LoadingIndicator() {
  const { t } = useLanguage()
  return (
    <span className="loading-pill">
      <span className="loading-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className="loading-wave" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </span>
      {t('loading')}
    </span>
  )
}

function LiveStatus({ state }: Readonly<{ state: BridgeState }>) {
  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="results__status">
      {state.phase === 'loading' && <LoadingIndicator />}
      {state.phase === 'success' && (
        <span className="visually-hidden" lang={state.language}>
          {state.plan.headline}
        </span>
      )}
    </div>
  )
}

export function ResultSection({ state }: Readonly<{ state: BridgeState }>) {
  const { t } = useLanguage()
  return (
    <section className="results" aria-labelledby="results-title">
      <h2 id="results-title" className="visually-hidden">
        {t('resultsTitle')}
      </h2>
      <LiveStatus state={state} />
      {state.phase === 'error' && (
        <p role="alert" className="alert-card surface-ink">
          {t(state.errorKey)}
        </p>
      )}
      {state.phase === 'success' && (
        <ResultErrorBoundary>
          <PlanLanguageContext value={state.language}>
            <PlanBento plan={state.plan} location={state.location} />
          </PlanLanguageContext>
        </ResultErrorBoundary>
      )}
    </section>
  )
}
