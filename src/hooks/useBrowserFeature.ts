'use client'
// Hydration-safe browser feature detection: false on the server and first paint, the real answer after hydration.
import { useSyncExternalStore } from 'react'

const subscribeToNothing = () => () => undefined
const reportUnsupported = () => false

/** detect must be cheap and side-effect free; it runs on every client render. */
export function useBrowserFeature(detect: () => boolean): boolean {
  return useSyncExternalStore(subscribeToNothing, detect, reportUnsupported)
}
