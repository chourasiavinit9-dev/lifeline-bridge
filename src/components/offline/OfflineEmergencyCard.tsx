'use client'
// Offline emergency card: national emergency numbers (always) and the last plan kept in this browser.
import { useLanguage } from '@/hooks/useLanguage'
import type { DictionaryKey } from '@/lib/i18n/dictionary'
import type { BridgePlan } from '@/lib/types/bridgeTypes'

const LAST_PLAN_ACTION_COUNT = 3

const EMERGENCY_NUMBERS: readonly { number: string; labelKey: DictionaryKey }[] = [
  { number: '112', labelKey: 'numberAll' },
  { number: '108', labelKey: 'numberAmbulance' },
  { number: '100', labelKey: 'numberPolice' },
  { number: '101', labelKey: 'numberFire' },
  { number: '14416', labelKey: 'numberMentalHealth' },
]

function LastPlanSummary({ plan }: Readonly<{ plan: BridgePlan }>) {
  const { t } = useLanguage()
  return (
    <div className="offline-last-plan">
      <h3>{t('lastPlanTitle')}</h3>
      <p>{plan.headline}</p>
      <ol className="numbered-list numbered-list--on-red">
        {plan.actions.slice(0, LAST_PLAN_ACTION_COUNT).map((action) => (
          <li key={action.id}>{action.text}</li>
        ))}
      </ol>
    </div>
  )
}

export function OfflineEmergencyCard({ lastPlan }: Readonly<{ lastPlan: BridgePlan | null }>) {
  const { t } = useLanguage()
  return (
    <section
      className="card card--offline surface-red"
      aria-labelledby="offline-title"
      role="region"
    >
      <h2 id="offline-title">{t('offlineTitle')}</h2>
      <p>{t('offlineBody')}</p>
      <h3>{t('emergencyNumbersTitle')}</h3>
      <ul className="number-list">
        {EMERGENCY_NUMBERS.map((entry) => (
          <li key={entry.number}>
            <a className="pill pill--call-white" href={`tel:${entry.number}`}>
              {entry.number} · {t(entry.labelKey)}
            </a>
          </li>
        ))}
      </ul>
      {lastPlan && <LastPlanSummary plan={lastPlan} />}
    </section>
  )
}
