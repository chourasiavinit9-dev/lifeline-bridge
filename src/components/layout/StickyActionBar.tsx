'use client'
// Phone sticky bottom bar: Call 112 and the main "Bridge it" button within thumb reach.
import { EMERGENCY_NUMBERS } from '@/lib/constants/emergencyNumbers'
import { useLanguage } from '@/hooks/useLanguage'

interface StickyActionBarProps {
  isBusy: boolean
  onBridge: () => void
}

/** Phone-first: the main action and Call 112 stay within thumb reach. */
export function StickyActionBar({ isBusy, onBridge }: Readonly<StickyActionBarProps>) {
  const { t } = useLanguage()
  return (
    <div className="action-bar">
      <a className="pill pill--call" href={`tel:${EMERGENCY_NUMBERS.allEmergencies}`}>
        {t('call112')}
      </a>
      <button
        type="button"
        className="pill pill--primary pill--glow"
        onClick={isBusy ? undefined : onBridge}
        aria-disabled={isBusy}
        aria-describedby="bridge-hint"
      >
        {isBusy ? t('bridging') : t('bridgeIt')}
      </button>
    </div>
  )
}
