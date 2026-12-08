'use client'
// Shown when live nearby search has nothing: real OpenStreetMap and Google Maps searches plus 112 and 108 calls.
import { EMERGENCY_NUMBERS } from '@/lib/constants/emergencyNumbers'
import { useLanguage } from '@/hooks/useLanguage'
import {
  buildMapSearchLinks,
  type MapSearchLink,
  type MapSearchTarget,
} from '@/lib/domain/nearby/mapSearchLinks'
import type { DictionaryKey } from '@/lib/i18n/dictionary'
import type { Coordinates } from '@/lib/types/bridgeTypes'

const TARGET_LABELS: Record<MapSearchTarget, DictionaryKey> = {
  hospital: 'searchHospital',
  pharmacy: 'searchPharmacy',
  policeStation: 'searchPoliceStation',
}

function MapSearchRow({ link }: Readonly<{ link: MapSearchLink }>) {
  const { t } = useLanguage()
  const label = t(TARGET_LABELS[link.target])
  const external = { target: '_blank', rel: 'noopener noreferrer' }
  return (
    <li className="fallback-list__row">
      <span className="fallback-list__label">{label}</span>
      <a className="pill pill--small pill--violet" href={link.openStreetMapUrl} {...external}>
        {t('openStreetMapLink')} <span className="visually-hidden">{label}</span>
      </a>
      <a className="pill pill--small pill--outline" href={link.googleMapsUrl} {...external}>
        {t('googleMapsLink')} <span className="visually-hidden">{label}</span>
      </a>
    </li>
  )
}

/** Never invents places: every link opens a real map search at the user's own coordinates. */
export function NearbyFallback({ origin }: Readonly<{ origin: Coordinates }>) {
  const { t } = useLanguage()
  return (
    <div className="nearby-fallback">
      <ul className="fallback-list">
        {buildMapSearchLinks(origin).map((link) => (
          <MapSearchRow key={link.target} link={link} />
        ))}
      </ul>
      <div className="pill-row">
        <a className="pill pill--call" href={`tel:${EMERGENCY_NUMBERS.allEmergencies}`}>
          {t('call112')}
        </a>
        <a className="pill pill--call" href={`tel:${EMERGENCY_NUMBERS.ambulance}`}>
          {t('callAmbulance')}
        </a>
      </div>
    </div>
  )
}
