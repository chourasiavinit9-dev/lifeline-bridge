'use client'
// Results region: live status pill (role=status), error alert (role=alert) and the full plan bento when ready.
import { FirstAidCard } from '@/components/results/FirstAidCard'
import { HandoffPanel } from '@/components/results/HandoffPanel'
import { MessyToStructured } from '@/components/results/MessyToStructured'
import { NearbyHelpPanel } from '@/components/results/NearbyHelpPanel'
import { ActionList } from '@/components/results/ActionList'
import { SosShareCard } from '@/components/results/SosShareCard'
import { StatusCard } from '@/components/results/StatusCard'
import { VerificationTimeline } from '@/components/results/VerificationTimeline'
import type { BridgeState } from '@/hooks/useBridge'
import { useLanguage } from '@/hooks/useLanguage'
import { useNearbyHelp } from '@/hooks/useNearbyHelp'
import type { BridgePlan, Coordinates } from '@/lib/types/bridgeTypes'

type ResultProps = Readonly<{ state: BridgeState; location: Coordinates | undefined }>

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

function PlanBento({
  plan,
  location,
}: Readonly<{ plan: BridgePlan; location: Coordinates | undefined }>) {
  const nearby = useNearbyHelp(location)
  return (
    <div className="result-grid">
      <StatusCard plan={plan} />
      <FirstAidCard guides={plan.firstAid} />
      <ActionList plan={plan} />
      <NearbyHelpPanel state={nearby} origin={location} />
      <SosShareCard plan={plan} location={location} />
      <MessyToStructured plan={plan} />
      <VerificationTimeline plan={plan} />
      <HandoffPanel handoffs={plan.handoffs} />
    </div>
  )
}

function LiveStatus({ state }: Readonly<{ state: BridgeState }>) {
  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="results__status">
      {state.phase === 'loading' && <LoadingIndicator />}
      {state.phase === 'success' && <span className="visually-hidden">{state.plan.headline}</span>}
    </div>
  )
}

export function ResultSection({ state, location }: ResultProps) {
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
      {state.phase === 'success' && <PlanBento plan={state.plan} location={location} />}
    </section>
  )
}
