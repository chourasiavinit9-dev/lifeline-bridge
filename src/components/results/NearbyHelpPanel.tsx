'use client'
// Nearby help: an accessible text list first (name, distance, Directions, Call), with a lazily loaded map beside it.
import dynamic from 'next/dynamic'
import { useLanguage } from '@/hooks/useLanguage'
import type { NearbyState } from '@/hooks/useNearbyHelp'
import type { NearbyPlace } from '@/lib/schemas/nearbySchemas'
import type { Coordinates } from '@/lib/types/bridgeTypes'

/** Leaflet is loaded only when there are places to show, so it never adds to first-load JavaScript. */
const NearbyMap = dynamic(() => import('@/components/results/NearbyMap'), { ssr: false })

function PlaceLinks({ place }: Readonly<{ place: NearbyPlace }>) {
  const { t } = useLanguage()
  return (
    <div className="place-card__links">
      <a
        className="pill pill--small pill--violet"
        href={place.directionsUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t('directions')} <span className="visually-hidden">{place.name}</span>
      </a>
      <a className="pill pill--small pill--outline" href={`tel:${place.callNumber}`}>
        {t('call')} {place.callNumber} <span className="visually-hidden">{place.name}</span>
      </a>
    </div>
  )
}

function PlaceItem({ place }: Readonly<{ place: NearbyPlace }>) {
  const { t } = useLanguage()
  return (
    <li className="place-card">
      <p className="place-card__name">{place.name}</p>
      <p className="place-card__meta">
        {place.category} · {place.distanceKm} {t('kmAway')}
      </p>
      <PlaceLinks place={place} />
    </li>
  )
}

function NearbyMessage({ state }: Readonly<{ state: NearbyState }>) {
  const { t } = useLanguage()
  if (state.phase === 'needsLocation') return <p>{t('nearbyNeedsLocation')}</p>
  if (state.phase === 'loading') return <p>{t('nearbyLoading')}</p>
  if (state.phase === 'unavailable') return <p>{t('nearbyUnavailable')}</p>
  return state.places.length === 0 ? <p>{t('nearbyEmpty')}</p> : null
}

function NearbyResults({
  places,
  origin,
}: Readonly<{ places: NearbyPlace[]; origin: Coordinates }>) {
  const { t } = useLanguage()
  return (
    <div className="nearby-layout">
      <ul className="place-list">
        {places.map((place) => (
          <PlaceItem key={place.id} place={place} />
        ))}
      </ul>
      <NearbyMap origin={origin} places={places} label={t('mapLabel')} />
    </div>
  )
}

export function NearbyHelpPanel({
  state,
  origin,
}: Readonly<{ state: NearbyState; origin: Coordinates | undefined }>) {
  const { t } = useLanguage()
  const places = state.phase === 'ready' ? state.places : []
  return (
    <section className="card card--nearby surface-white" aria-labelledby="nearby-title">
      <h2 id="nearby-title">{t('nearbyTitle')}</h2>
      <div aria-live="polite">
        <NearbyMessage state={state} />
      </div>
      {places.length > 0 && origin && <NearbyResults places={places} origin={origin} />}
    </section>
  )
}
