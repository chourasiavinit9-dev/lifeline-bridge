'use client'
// "Use my location": asks the browser once, on a button press; coordinates stay in memory only.
import { useCallback, useState } from 'react'
import type { Coordinates } from '@/lib/types/bridgeTypes'

export type LocationState =
  | { phase: 'idle' }
  | { phase: 'locating' }
  /** `isExample` marks a demo city set by an example pill; it is not where the person is. */
  | { phase: 'located'; coordinates: Coordinates; isExample: boolean }
  | { phase: 'unavailable'; reason: LocationFailure }

/** Why a position could not be found, so the person is told what to try next. */
export type LocationFailure = 'blocked' | 'noSignal' | 'timedOut' | 'unsupported'

const PERMISSION_DENIED_CODE = 1
const TIMEOUT_CODE = 3

/** Tried first: a satellite fix on phones. */
const PRECISE_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 10_000,
  maximumAge: 60_000,
}

/** Tried once if the precise attempt times out or has no signal: Wi-Fi or cell position, good enough for nearby help. */
const COARSE_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 10_000,
  maximumAge: 300_000,
}

function describeFailure(error: GeolocationPositionError): LocationFailure {
  if (error.code === PERMISSION_DENIED_CODE) return 'blocked'
  return error.code === TIMEOUT_CODE ? 'timedOut' : 'noSignal'
}

/** Asks the browser for the current position and reports every outcome through onChange. */
function locateDevice(onChange: (state: LocationState) => void): void {
  if (!('geolocation' in navigator)) {
    onChange({ phase: 'unavailable', reason: 'unsupported' })
    return
  }
  onChange({ phase: 'locating' })
  const succeed = ({ coords }: GeolocationPosition) =>
    onChange({
      phase: 'located',
      isExample: false,
      coordinates: { latitude: coords.latitude, longitude: coords.longitude },
    })
  const fail = (error: GeolocationPositionError) =>
    onChange({ phase: 'unavailable', reason: describeFailure(error) })
  navigator.geolocation.getCurrentPosition(
    succeed,
    (error) => {
      if (error.code === PERMISSION_DENIED_CODE) fail(error)
      else navigator.geolocation.getCurrentPosition(succeed, fail, COARSE_OPTIONS)
    },
    PRECISE_OPTIONS,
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
