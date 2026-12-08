'use client'
// Offline emergency card: national emergency numbers (always) and the last plan kept in this browser.
import { EMERGENCY_NUMBERS } from '@/lib/constants/emergencyNumbers'
import { useLanguage } from '@/hooks/useLanguage'
import type { DictionaryKey } from '@/lib/i18n/dictionary'
import type { BridgePlan, Language } from '@/lib/types/bridgeTypes'

const LAST_PLAN_ACTION_COUNT = 3

const OFFLINE_NUMBER_LIST: readonly { number: string; labelKey: DictionaryKey }[] = [
  { number: EMERGENCY_NUMBERS.allEmergencies, labelKey: 'numberAll' },
  { number: EMERGENCY_NUMBERS.ambulance, labelKey: 'numberAmbulance' },
  { number: EMERGENCY_NUMBERS.police, labelKey: 'numberPolice' },
  { number: EMERGENCY_NUMBERS.fire, labelKey: 'numberFire' },
  { number: EMERGENCY_NUMBERS.mentalHealth, labelKey: 'numberMentalHealth' },
]

/** A saved headline is a fixed template in the plan's language, so its script tells which one it is. */
const readSavedLanguage = (plan: BridgePlan): Language =>
  /\p{Script=Devanagari}/u.test(plan.headline) ? 'hi' : 'en'

function LastPlanSummary({ plan }: Readonly<{ plan: BridgePlan }>) {
  const { t } = useLanguage()
  const planLanguage = readSavedLanguage(plan)
  return (
    <div className="offline-last-plan">
      <h3>{t('lastPlanTitle')}</h3>
      <p lang={planLanguage}>{plan.headline}</p>
      <ol className="numbered-list numbered-list--on-red" lang={planLanguage}>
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
        {OFFLINE_NUMBER_LIST.map((entry) => (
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
