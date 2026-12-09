'use client'
// Link to plan another route in Google Maps, shown with the actions of a traffic report.
import { useLanguage } from '@/hooks/useLanguage'
import { buildDrivingDirectionsUrl } from '@/lib/domain/nearby/mapSearchLinks'
import type { Coordinates } from '@/lib/types/bridgeTypes'

export function RouteLink({ origin }: Readonly<{ origin: Coordinates | undefined }>) {
  const { t } = useLanguage()
  return (
    <div>
      <a
        className="pill pill--small pill--violet"
        href={buildDrivingDirectionsUrl(origin)}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t('routeLink')}
      </a>
      <p className="field-note">{t('routeNote')}</p>
    </div>
  )
}
