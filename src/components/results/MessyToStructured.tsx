'use client'
// "Messy to structured": the original text with each extracted fact highlighted, labelled and keyboard-focusable.
import { useState } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import { usePlanLanguage } from '@/hooks/usePlanLanguage'
import {
  buildHighlightSegments,
  findFactEvidence,
  type HighlightedFact,
  type TextSegment,
} from '@/lib/domain/trust/factHighlights'
import type { DictionaryKey } from '@/lib/i18n/dictionary'
import type { BridgePlan } from '@/lib/types/bridgeTypes'

const FACT_LABEL_KEYS: Record<HighlightedFact['kind'], DictionaryKey> = {
  medicine: 'factMedicine',
  symptom: 'factSymptom',
  condition: 'factCondition',
  place: 'factPlace',
  claim: 'factClaim',
}

function FactMark({
  segment,
  onActivate,
}: Readonly<{
  segment: Extract<TextSegment, { kind: 'fact' }>
  onActivate: (fact: HighlightedFact) => void
}>) {
  const { t } = useLanguage()
  const activate = () => onActivate(segment.fact)
  return (
    <button
      type="button"
      className="fact-mark"
      onFocus={activate}
      onMouseEnter={activate}
      onClick={activate}
      aria-describedby="fact-detail"
    >
      <mark>{segment.text}</mark>{' '}
      <span className="fact-mark__label">{t(FACT_LABEL_KEYS[segment.fact.kind])}</span>
    </button>
  )
}

function FactDetail({ fact, plan }: Readonly<{ fact: HighlightedFact | null; plan: BridgePlan }>) {
  const { t } = useLanguage()
  const planLanguage = usePlanLanguage()
  if (!fact) return <p className="field-note">{t('messyHint')}</p>
  const evidence = findFactEvidence(fact, plan)
  return (
    <div className="fact-detail__body">
      <p>
        <strong>{fact.value}</strong> → {t(FACT_LABEL_KEYS[fact.kind])}
      </p>
      {evidence.length === 0 && <p>{t('factNotChecked')}</p>}
      <ul lang={planLanguage}>
        {evidence.map((evidenceItem) => (
          <li key={evidenceItem.id}>
            {evidenceItem.summary} ({evidenceItem.source})
          </li>
        ))}
      </ul>
    </div>
  )
}

export function MessyToStructured({ plan }: Readonly<{ plan: BridgePlan }>) {
  const { t } = useLanguage()
  const [activeFact, setActiveFact] = useState<HighlightedFact | null>(null)
  const segments = buildHighlightSegments(plan.sourceText, plan.facts)
  const hasFacts = segments.some((segment) => segment.kind === 'fact')
  return (
    <section className="card card--messy surface-white" aria-labelledby="messy-title">
      <h2 id="messy-title">{t('messyTitle')}</h2>
      {!hasFacts && <p>{t('messyNoFacts')}</p>}
      <p className="messy-text">
        {segments.map((segment, index) =>
          segment.kind === 'fact' ? (
            <FactMark key={segment.fact.id} segment={segment} onActivate={setActiveFact} />
          ) : (
            <span key={`plain-${index}`}>{segment.text}</span>
          ),
        )}
      </p>
      <div id="fact-detail" className="fact-detail" aria-live="polite">
        <FactDetail fact={activeFact} plan={plan} />
      </div>
    </section>
  )
}
