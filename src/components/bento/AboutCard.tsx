'use client'
// The violet "What is this?" card with counts taken from the real configuration.
import { useLanguage } from '@/hooks/useLanguage'
import { COVERAGE_COUNTS } from '@/lib/constants/appCoverage'
import type { DictionaryKey } from '@/lib/i18n/dictionary'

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
        {COUNT_ITEMS.map((countItem) => (
          <li key={countItem.labelKey} className="count-list__item">
            <span className="count-list__value">{countItem.value}</span>{' '}
            <span>{t(countItem.labelKey)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
