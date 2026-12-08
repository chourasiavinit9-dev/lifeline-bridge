'use client'
// The lime hero card: the giant "LifeLine Bridge" wordmark, the tagline and the decorative starburst.
import { Starburst } from '@/components/icons/Starburst'
import { useLanguage } from '@/hooks/useLanguage'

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
