'use client'
// "Use my location": asks the browser once, on a button press; coordinates stay in memory only.
import { useCallback, useState } from 'react'
import type { Coordinates } from '@/lib/types/bridgeTypes'

export type LocationState =
  | { phase: 'idle' }
  | { phase: 'locating' }
  | { phase: 'located'; coordinates: Coordinates }
  | { phase: 'unavailable' }

const POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10_000,
  maximumAge: 60_000,
}

/** Asks the browser for the current position and reports every outcome through onChange. */
function locateDevice(onChange: (state: LocationState) => void): void {
  if (!('geolocation' in navigator)) {
    onChange({ phase: 'unavailable' })
    return
  }
  onChange({ phase: 'locating' })
  navigator.geolocation.getCurrentPosition(
    ({ coords }) =>
      onChange({
        phase: 'located',
        coordinates: { latitude: coords.latitude, longitude: coords.longitude },
      }),
    () => onChange({ phase: 'unavailable' }),
    POSITION_OPTIONS,
  )
}

/** setManualLocation lets examples supply a demo location without asking for permission. */
export function useGeolocation() {
  const [location, setLocation] = useState<LocationState>({ phase: 'idle' })

  const requestLocation = useCallback(() => locateDevice(setLocation), [])
  const setManualLocation = useCallback(
    (coordinates: Coordinates) => setLocation({ phase: 'located', coordinates }),
    [],
  )
  const coordinates = location.phase === 'located' ? location.coordinates : undefined
  return { location, coordinates, requestLocation, setManualLocation }
}
