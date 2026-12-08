'use client'
// Header button that pauses every animation on the page (WCAG 2.2.2); the pressed state is shown with a tick too.
import { useAnimationPause } from '@/hooks/useAnimationPause'
import { useLanguage } from '@/hooks/useLanguage'

export function MotionToggle() {
  const { t } = useLanguage()
  const { isPaused, togglePause } = useAnimationPause()
  return (
    <button
      type="button"
      className="pill pill--ghost pill--small motion-toggle"
      aria-pressed={isPaused}
      onClick={togglePause}
    >
      {isPaused ? <span aria-hidden="true">✓</span> : null}
      {t('pauseAnimations')}
    </button>
  )
}
