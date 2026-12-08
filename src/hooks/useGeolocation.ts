'use client'
// "Use my location": asks the browser once, on a button press; coordinates stay in memory only.
import { useCallback, useState } from 'react'
import type { Coordinates } from '@/lib/types/bridgeTypes'

export type LocationState =
  | { phase: 'idle' }
  | { phase: 'locating' }
  | { phase: 'located'; coordinates: Coordinates }
  | { phase: 'unavailable' }

const LOCATION_TIMEOUT_MS = 10_000
const LOCATION_MAX_AGE_MS = 60_000

/** setManualLocation lets examples supply a demo location without asking for permission. */
export function useGeolocation() {
  const [location, setLocation] = useState<LocationState>({ phase: 'idle' })

  const requestLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setLocation({ phase: 'unavailable' })
      return
    }
    setLocation({ phase: 'locating' })
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setLocation({
          phase: 'located',
          coordinates: { latitude: coords.latitude, longitude: coords.longitude },
        }),
      () => setLocation({ phase: 'unavailable' }),
      { enableHighAccuracy: true, timeout: LOCATION_TIMEOUT_MS, maximumAge: LOCATION_MAX_AGE_MS },
    )
  }, [])

  const setManualLocation = useCallback(
    (coordinates: Coordinates) => setLocation({ phase: 'located', coordinates }),
    [],
  )
  const coordinates = location.phase === 'located' ? location.coordinates : undefined
  return { location, coordinates, requestLocation, setManualLocation }
}
