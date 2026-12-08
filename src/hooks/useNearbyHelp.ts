'use client'
// Loads nearby hospitals, pharmacies, police and fire stations from /api/nearby whenever a location is known.
import { useEffect, useState } from 'react'
import { postJson } from '@/lib/client/postJson'
import type { NearbyPlace } from '@/lib/schemas/nearbySchemas'
import type { Coordinates } from '@/lib/types/bridgeTypes'

export type NearbyState =
  | { phase: 'needsLocation' }
  | { phase: 'loading' }
  | { phase: 'ready'; places: NearbyPlace[]; isStale: boolean }
  | { phase: 'unavailable' }

/** The response schema is loaded with the first lookup, not with the page. */
async function fetchNearby(latitude: number, longitude: number) {
  const { nearbyResponseSchema } = await import('@/lib/schemas/nearbySchemas')
  return postJson('/api/nearby', { latitude, longitude }, nearbyResponseSchema)
}

type SettledNearby = Extract<NearbyState, { phase: 'ready' | 'unavailable' }>

/** Results are stored per location key, so "loading" is derived and never set inside the effect. */
export function useNearbyHelp(coordinates: Coordinates | undefined): NearbyState {
  const [settled, setSettled] = useState<{ key: string; nearby: SettledNearby } | null>(null)
  const locationKey = coordinates ? `${coordinates.latitude},${coordinates.longitude}` : null

  useEffect(() => {
    if (!coordinates || !locationKey) return
    let isCurrent = true
    const { latitude, longitude } = coordinates
    void fetchNearby(latitude, longitude).then((outcome) => {
      const isUsable = outcome.kind === 'ok' && !outcome.data.isUnavailable
      const settledNearby: SettledNearby = isUsable
        ? { phase: 'ready', places: outcome.data.places, isStale: outcome.data.isStale }
        : { phase: 'unavailable' }
      if (isCurrent) setSettled({ key: locationKey, nearby: settledNearby })
    })
    return () => {
      isCurrent = false
    }
  }, [coordinates, locationKey])

  if (!locationKey) return { phase: 'needsLocation' }
  return settled?.key === locationKey ? settled.nearby : { phase: 'loading' }
}
