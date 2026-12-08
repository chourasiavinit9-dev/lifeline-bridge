'use client'
// "Use my location": asks the browser once, on a button press; coordinates stay in memory only.
import { useCallback, useState } from 'react'
import type { Coordinates } from '@/lib/types/bridgeTypes'

export type LocationState =
  | { phase: 'idle' }
  | { phase: 'locating' }
  /** `isExample` marks a demo city set by an example pill; it is not where the person is. */
  | { phase: 'located'; coordinates: Coordinates; isExample: boolean }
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
        isExample: false,
        coordinates: { latitude: coords.latitude, longitude: coords.longitude },
      }),
    () => onChange({ phase: 'unavailable' }),
    POSITION_OPTIONS,
  )
}

/** Examples supply a demo location without asking for permission; it never outlives the example. */
export function useGeolocation() {
  const [location, setLocation] = useState<LocationState>({ phase: 'idle' })

  const requestLocation = useCallback(() => locateDevice(setLocation), [])
  const setExampleLocation = useCallback(
    (coordinates: Coordinates) => setLocation({ phase: 'located', coordinates, isExample: true }),
    [],
  )
  const dropExampleLocation = useCallback(
    () =>
      setLocation((current) =>
        current.phase === 'located' && current.isExample ? { phase: 'idle' } : current,
      ),
    [],
  )
  const coordinates = location.phase === 'located' ? location.coordinates : undefined
  return { location, coordinates, requestLocation, setExampleLocation, dropExampleLocation }
}
