'use client'
// One-tap SOS: shows the prefilled message with WhatsApp, SMS, Copy and native Share; nothing is sent automatically.
import { useLanguage } from '@/hooks/useLanguage'
import { usePlanLanguage } from '@/hooks/usePlanLanguage'
import { useShareActions } from '@/hooks/useShareActions'
import { buildShareLinks, buildSosMessage } from '@/lib/domain/sos/sosMessage'
import type { BridgePlan, Coordinates } from '@/lib/types/bridgeTypes'

function CopyAndShareButtons({ message }: Readonly<{ message: string }>) {
  const { t } = useLanguage()
  const share = useShareActions(message)
  return (
    <>
      <button type="button" className="pill pill--ink" onClick={() => void share.copyMessage()}>
        {t('shareCopy')}
      </button>
      {share.canShareNatively && (
        <button type="button" className="pill pill--ink" onClick={() => void share.shareNatively()}>
          {t('shareNative')}
        </button>
      )}
      <span className="field-note share-feedback" role="status">
        {share.isCopied ? t('copied') : ''}
      </span>
    </>
  )
}

function ShareButtons({ message }: Readonly<{ message: string }>) {
  const { t } = useLanguage()
  const { whatsappUrl, smsUrl } = buildShareLinks(message)
  return (
    <div className="pill-row">
      <a className="pill pill--ink" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
        {t('shareWhatsApp')}
      </a>
      <a className="pill pill--ink" href={smsUrl}>
        {t('shareSms')}
      </a>
      <CopyAndShareButtons message={message} />
    </div>
  )
}

export function SosShareCard({
  plan,
  location,
}: Readonly<{ plan: BridgePlan; location: Coordinates | undefined }>) {
  const { t } = useLanguage()
  const planLanguage = usePlanLanguage()
  const message = buildSosMessage({ plan, language: planLanguage, ...(location && { location }) })
  return (
    <section className="card card--sos surface-lime" aria-labelledby="sos-title">
      <h2 id="sos-title">{t('sosTitle')}</h2>
      <p className="field-note">{t('sosHint')}</p>
      <pre className="sos-message" lang={planLanguage}>
        {message}
      </pre>
      <ShareButtons message={message} />
    </section>
  )
}
