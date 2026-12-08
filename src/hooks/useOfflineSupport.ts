'use client'
// Offline support: registers the service worker, tracks connectivity and reads the last plan from this browser.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { loadLastPlan } from '@/lib/client/lastPlanStorage'
import type { BridgePlan } from '@/lib/types/bridgeTypes'

function subscribeToConnectivity(listener: () => void): () => void {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}

const readIsOffline = () => !navigator.onLine
const readServerIsOffline = () => false

/** isOffline follows the browser's online/offline events; the last plan is read only when offline. */
export function useOfflineSupport() {
  const isOffline = useSyncExternalStore(
    subscribeToConnectivity,
    readIsOffline,
    readServerIsOffline,
  )
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
    }
  }, [])
  const [lastPlan, setLastPlan] = useState<BridgePlan | null>(null)
  useEffect(() => {
    if (!isOffline) return
    let isCurrent = true
    void loadLastPlan().then((plan) => {
      if (isCurrent) setLastPlan(plan)
    })
    return () => {
      isCurrent = false
    }
  }, [isOffline])
  return { isOffline, lastPlan }
}
