'use client'
// The "Pause animations" setting: remembered in this browser and applied to <html> so CSS can stop all motion.
import { useEffect, useSyncExternalStore } from 'react'
import { createStoredPreference } from '@/lib/client/storedPreference'

type MotionSetting = 'running' | 'paused'

const motionPreference = createStoredPreference<MotionSetting>('lifeline:motion', (stored) =>
  stored === 'paused' ? 'paused' : 'running',
)

const readServerSetting = (): MotionSetting => 'running'

export function useAnimationPause() {
  const setting = useSyncExternalStore(
    motionPreference.subscribe,
    motionPreference.getSnapshot,
    readServerSetting,
  )
  useEffect(() => {
    document.documentElement.dataset.motion = setting
  }, [setting])
  const isPaused = setting === 'paused'
  const togglePause = () => motionPreference.set(isPaused ? 'running' : 'paused')
  return { isPaused, togglePause }
}
