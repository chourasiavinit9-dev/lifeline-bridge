'use client'
// The ranked actions for a plan, as a numbered list, with a route link for traffic reports.
import { RouteLink } from '@/components/results/RouteLink'
import { useLanguage } from '@/hooks/useLanguage'
import { usePlanLanguage } from '@/hooks/usePlanLanguage'
import type { BridgePlan, Coordinates } from '@/lib/types/bridgeTypes'

export function ActionList({
  plan,
  location,
}: Readonly<{ plan: BridgePlan; location?: Coordinates }>) {
  const { t } = useLanguage()
  const planLanguage = usePlanLanguage()
  return (
    <section className="card card--actions surface-white" aria-labelledby="actions-title">
      <h2 id="actions-title">{t('actionsTitle')}</h2>
      <ol className="numbered-list" lang={planLanguage}>
        {plan.actions.map((action) => (
          <li key={action.id}>{action.text}</li>
        ))}
      </ol>
      {plan.facts.civicEvents.includes('traffic') && <RouteLink origin={location} />}
    </section>
  )
}
