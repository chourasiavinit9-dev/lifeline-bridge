'use client'
// First-aid card: numbered, cited steps for each fired emergency rule, labelled as general guidance.
import { useLanguage } from '@/hooks/useLanguage'
import type { FirstAidGuide } from '@/lib/types/bridgeTypes'

function FirstAidGuideBlock({ guide }: Readonly<{ guide: FirstAidGuide }>) {
  const { t } = useLanguage()
  return (
    <article className="first-aid-guide">
      <h3>{guide.title}</h3>
      <ol className="numbered-list numbered-list--on-violet">
        {guide.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="source-line">
        {t('sourceLabel')}:{' '}
        <a href={guide.sourceUrl} target="_blank" rel="noopener noreferrer">
          {guide.source}
        </a>
      </p>
    </article>
  )
}

export function FirstAidCard({ guides }: Readonly<{ guides: FirstAidGuide[] }>) {
  const { t } = useLanguage()
  if (guides.length === 0) return null
  return (
    <section className="card card--first-aid surface-violet" aria-labelledby="first-aid-title">
      <h2 id="first-aid-title">{t('firstAidTitle')}</h2>
      <p className="field-note">{t('firstAidDisclaimer')}</p>
      {guides.map((guide) => (
        <FirstAidGuideBlock key={guide.ruleId} guide={guide} />
      ))}
    </section>
  )
}
