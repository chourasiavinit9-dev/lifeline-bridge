'use client'
// Plan summary: status card (icon + text, never colour alone), ranked actions and the Listen button.
import { useEffect, useRef } from 'react'
import { StatusIcon } from '@/components/icons/StatusIcon'
import { useLanguage } from '@/hooks/useLanguage'
import { useSpeechReader } from '@/hooks/useSpeechReader'
import type { DictionaryKey } from '@/lib/i18n/dictionary'
import type { BridgePlan, PlanStatus } from '@/lib/types/bridgeTypes'

type PlanProps = Readonly<{ plan: BridgePlan }>

const STATUS_PRESENTATION: Record<PlanStatus, { surface: string; labelKey: DictionaryKey }> = {
  emergency: { surface: 'surface-red', labelKey: 'statusEmergency' },
  act: { surface: 'surface-lime', labelKey: 'statusAct' },
  review: { surface: 'surface-ink', labelKey: 'statusReview' },
  degraded: { surface: 'surface-ink', labelKey: 'statusDegraded' },
}

function ListenButton({ plan }: PlanProps) {
  const { language, t } = useLanguage()
  const reader = useSpeechReader(language)
  if (!reader.isSupported) return null
  const steps = plan.firstAid.flatMap((guide) => guide.steps)
  const lines = [plan.headline, ...steps, ...plan.actions.map((action) => action.text)]
  const toggle = () => (reader.isSpeaking ? reader.stop() : reader.speak(lines))
  return (
    <button
      type="button"
      className="pill pill--outline"
      aria-pressed={reader.isSpeaking}
      onClick={toggle}
    >
      {reader.isSpeaking ? t('stopListening') : t('listen')}
    </button>
  )
}

function StatusLabel({ status }: Readonly<{ status: PlanStatus }>) {
  const { t } = useLanguage()
  const needsReview = status === 'review' || status === 'degraded'
  return (
    <p className="status-label">
      <StatusIcon name={status} /> <span>{t(STATUS_PRESENTATION[status].labelKey)}</span>
      {needsReview && <span className="chip chip--orange">{t('needsReviewChip')}</span>}
    </p>
  )
}

function StatusActions({ plan }: PlanProps) {
  const { t } = useLanguage()
  const callNumber = plan.emergencies[0]?.emergencyNumber ?? '112'
  return (
    <div className="status-card__actions">
      {plan.status === 'emergency' && (
        <a className="pill pill--call-white pulse" href={`tel:${callNumber}`}>
          {t('callNumber', { number: callNumber })}
        </a>
      )}
      <ListenButton plan={plan} />
    </div>
  )
}

/** Receives focus when a new plan arrives so keyboard and screen-reader users land on the result. */
export function StatusCard({ plan }: PlanProps) {
  const { t } = useLanguage()
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => headingRef.current?.focus(), [plan])
  return (
    <section
      className={`card card--status ${STATUS_PRESENTATION[plan.status].surface} pop-in`}
      aria-labelledby="plan-heading"
    >
      <StatusLabel status={plan.status} />
      <h2 id="plan-heading" ref={headingRef} tabIndex={-1}>
        {plan.headline}
      </h2>
      <p className="safety-net">{plan.safetyNet}</p>
      <StatusActions plan={plan} />
      {plan.isFromCache && <p className="field-note">{t('fromCache')}</p>}
    </section>
  )
}

export function ActionList({ plan }: PlanProps) {
  const { t } = useLanguage()
  return (
    <section className="card card--actions surface-white" aria-labelledby="actions-title">
      <h2 id="actions-title">{t('actionsTitle')}</h2>
      <ol className="numbered-list">
        {plan.actions.map((action) => (
          <li key={action.id}>{action.text}</li>
        ))}
      </ol>
    </section>
  )
}
