'use client'
// "Why should I trust this?": vertical violet line with lime nodes; each step shows pass/warning as text and its source.
import { StatusIcon } from '@/components/icons/StatusIcon'
import { useLanguage } from '@/hooks/useLanguage'
import { usePlanLanguage } from '@/hooks/usePlanLanguage'
import {
  buildVerificationTimeline,
  type TimelineStep,
} from '@/lib/domain/trust/verificationTimeline'
import type { BridgePlan } from '@/lib/types/bridgeTypes'

function TimelineSource({ step }: Readonly<{ step: TimelineStep }>) {
  if (!step.sourceUrl) return <span>{step.source}</span>
  return (
    <a href={step.sourceUrl} target="_blank" rel="noopener noreferrer">
      {step.source}
    </a>
  )
}

function TimelineItem({ step }: Readonly<{ step: TimelineStep }>) {
  const { t } = useLanguage()
  const planLanguage = usePlanLanguage()
  const isPass = step.outcome === 'pass'
  return (
    <li className={`timeline__step timeline__step--${step.outcome}`}>
      <span className="timeline__node" aria-hidden="true" />
      <p className="timeline__outcome">
        <StatusIcon name={step.outcome} /> {isPass ? t('outcomePass') : t('outcomeWarning')}
      </p>
      <p className="timeline__label" lang={planLanguage}>
        {step.label}
      </p>
      <p className="source-line">
        {t('sourceLabel')}: <TimelineSource step={step} />
      </p>
    </li>
  )
}

export function VerificationTimeline({ plan }: Readonly<{ plan: BridgePlan }>) {
  const { t } = useLanguage()
  const steps = buildVerificationTimeline(plan)
  return (
    <section className="card card--timeline surface-white" aria-labelledby="timeline-title">
      <h2 id="timeline-title">{t('timelineTitle')}</h2>
      <ol className="timeline">
        {steps.map((step) => (
          <TimelineItem key={step.id} step={step} />
        ))}
      </ol>
    </section>
  )
}
