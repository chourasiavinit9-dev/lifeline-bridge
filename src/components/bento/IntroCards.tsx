'use client'
// Intro bento cards: the lime hero with the giant wordmark and the violet "What is this?" card with live counts.
import { Starburst } from '@/components/icons/StatusIcon'
import { useLanguage } from '@/hooks/useLanguage'
import { COVERAGE_COUNTS } from '@/lib/constants/appCoverage'
import type { DictionaryKey } from '@/lib/i18n/dictionary'

export function HeroCard() {
  const { t } = useLanguage()
  return (
    <section className="card card--hero surface-lime" aria-labelledby="app-title">
      <Starburst />
      <h1 id="app-title" className="wordmark">
        <span>LifeLine</span> <span>Bridge</span>
      </h1>
      <p className="hero__tagline">{t('tagline')}</p>
    </section>
  )
}

const COUNT_ITEMS: readonly { value: number; labelKey: DictionaryKey }[] = [
  { value: COVERAGE_COUNTS.domains, labelKey: 'countDomains' },
  { value: COVERAGE_COUNTS.inputs, labelKey: 'countInputs' },
  { value: COVERAGE_COUNTS.sources, labelKey: 'countSources' },
]

export function AboutCard() {
  const { t } = useLanguage()
  return (
    <section className="card card--about surface-violet" aria-labelledby="about-title">
      <h2 id="about-title">{t('aboutTitle')}</h2>
      <p>{t('aboutBody')}</p>
      <ul className="count-list">
        {COUNT_ITEMS.map((item) => (
          <li key={item.labelKey} className="count-list__item">
            <span className="count-list__value">{item.value}</span> <span>{t(item.labelKey)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
