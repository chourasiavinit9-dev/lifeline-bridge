'use client'
// The ranked actions for a plan, as a numbered list.
import { useLanguage } from '@/hooks/useLanguage'
import { usePlanLanguage } from '@/hooks/usePlanLanguage'
import type { BridgePlan } from '@/lib/types/bridgeTypes'

export function ActionList({ plan }: Readonly<{ plan: BridgePlan }>) {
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
    </section>
  )
}
