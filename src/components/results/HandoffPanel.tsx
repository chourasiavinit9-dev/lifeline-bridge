'use client'
// Handoffs for professionals: download FHIR/CAP/Open311 drafts and show the signed clinician QR (generated lazily).
import { useState } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import type { DictionaryKey } from '@/lib/i18n/dictionary'
import type { Handoffs } from '@/lib/types/bridgeTypes'

interface DraftFile {
  key: keyof Omit<Handoffs, 'clinicianPacket'>
  labelKey: DictionaryKey
  fileName: string
  mimeType: string
}

const DRAFT_FILES: readonly DraftFile[] = [
  {
    key: 'fhirBundleJson',
    labelKey: 'downloadFhir',
    fileName: 'lifeline-fhir-bundle.json',
    mimeType: 'application/fhir+json',
  },
  {
    key: 'capAlertXml',
    labelKey: 'downloadCap',
    fileName: 'lifeline-cap-alert.xml',
    mimeType: 'application/xml',
  },
  {
    key: 'open311Json',
    labelKey: 'downloadOpen311',
    fileName: 'lifeline-open311.json',
    mimeType: 'application/json',
  },
]
const QR_MARGIN_MODULES = 2

interface QrMatrix {
  size: number
  path: string
}

/** The qrcode library is imported only on demand; dark modules become one SVG path, with no innerHTML or image element. */
async function buildQrMatrix(packet: string): Promise<QrMatrix> {
  const { create } = await import('qrcode')
  const { modules } = create(packet, { errorCorrectionLevel: 'M' })
  const commands: string[] = []
  for (let row = 0; row < modules.size; row += 1) {
    for (let column = 0; column < modules.size; column += 1) {
      if (modules.get(row, column))
        commands.push(`M${column + QR_MARGIN_MODULES} ${row + QR_MARGIN_MODULES}h1v1h-1z`)
    }
  }
  return { size: modules.size + QR_MARGIN_MODULES * 2, path: commands.join('') }
}

function QrSvg({ qr }: Readonly<{ qr: QrMatrix }>) {
  const { t } = useLanguage()
  return (
    <svg
      className="qr-image"
      viewBox={`0 0 ${qr.size} ${qr.size}`}
      role="img"
      aria-label={t('qrAlt')}
    >
      <rect width={qr.size} height={qr.size} fill="#FFFFFF" />
      <path d={qr.path} fill="#14121F" />
    </svg>
  )
}

function ClinicianQr({ packet }: Readonly<{ packet: string }>) {
  const { t } = useLanguage()
  const [qr, setQr] = useState<QrMatrix | null>(null)
  if (qr) return <QrSvg qr={qr} />
  return (
    <button
      type="button"
      className="pill pill--violet"
      onClick={() => void buildQrMatrix(packet).then(setQr)}
    >
      {t('showQr')}
    </button>
  )
}

function DraftDownloads({ handoffs }: Readonly<{ handoffs: Handoffs }>) {
  const { t } = useLanguage()
  const available = DRAFT_FILES.flatMap((file) => {
    const content = handoffs[file.key]
    return content ? [{ ...file, content }] : []
  })
  return (
    <div className="pill-row">
      {available.map((file) => (
        <a
          key={file.key}
          className="pill pill--outline"
          href={`data:${file.mimeType};charset=utf-8,${encodeURIComponent(file.content)}`}
          download={file.fileName}
        >
          {t(file.labelKey)}
        </a>
      ))}
    </div>
  )
}

export function HandoffPanel({ handoffs }: Readonly<{ handoffs: Handoffs }>) {
  const { t } = useLanguage()
  if (Object.keys(handoffs).length === 0) return null
  return (
    <section className="card card--handoff surface-white" aria-labelledby="handoff-title">
      <h2 id="handoff-title">{t('handoffTitle')}</h2>
      <p className="field-note">{t('handoffHint')}</p>
      <DraftDownloads handoffs={handoffs} />
      {handoffs.clinicianPacket && <ClinicianQr packet={handoffs.clinicianPacket} />}
    </section>
  )
}
