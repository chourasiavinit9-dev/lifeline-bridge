'use client'
// Page chrome: decorative background blobs, the sticky bottom action bar and the footer.
import { useLanguage } from '@/hooks/useLanguage'

/** Two very soft drifting blobs behind the content; hidden from assistive tech and from print. */
export function BackgroundBlobs() {
  return (
    <div className="background-blobs" aria-hidden="true">
      <span className="background-blobs__violet" />
      <span className="background-blobs__lime" />
    </div>
  )
}

interface StickyActionBarProps {
  isBusy: boolean
  onBridge: () => void
}

/** Phone-first: the main action and Call 112 stay within thumb reach. */
export function StickyActionBar({ isBusy, onBridge }: Readonly<StickyActionBarProps>) {
  const { t } = useLanguage()
  return (
    <div className="action-bar">
      <a className="pill pill--call" href="tel:112">
        {t('call112')}
      </a>
      <button
        type="button"
        className="pill pill--primary pill--glow"
        onClick={onBridge}
        disabled={isBusy}
        aria-describedby="bridge-hint"
      >
        {isBusy ? t('bridging') : t('bridgeIt')}
      </button>
    </div>
  )
}

export function AppFooter() {
  const { t } = useLanguage()
  return (
    <footer className="app-footer">
      <p>{t('safetyBody')}</p>
      <p>{t('footerNote')}</p>
    </footer>
  )
}
