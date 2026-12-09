'use client'
// Workbench tool row: dictation, photo and voice-note file pickers, and "Use my location", plus attachment chips.
import type { ChangeEvent } from 'react'
import { useLanguage } from '@/hooks/useLanguage'
import type { LocationState } from '@/hooks/useGeolocation'
import type { Workbench } from '@/hooks/useWorkbench'
import type { DictionaryKey } from '@/lib/i18n/dictionary'

function readFirstFile(
  event: ChangeEvent<HTMLInputElement>,
  onFile: (file: File) => Promise<void>,
) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (file) void onFile(file)
}

function DictationButton({ dictation }: Readonly<{ dictation: Workbench['dictation'] }>) {
  const { t } = useLanguage()
  if (!dictation.isSupported) return null
  const { isListening } = dictation
  return (
    <button
      type="button"
      className="pill pill--lime"
      aria-pressed={isListening}
      onClick={isListening ? dictation.stop : dictation.start}
    >
      {isListening ? t('dictateStop') : t('dictateStart')}
    </button>
  )
}

/** The input carries the name; the visible copy is hidden from screen readers so it is not read twice. */
function FilePicker({
  id,
  label,
  accept,
  onFile,
}: Readonly<{
  id: string
  label: string
  accept: string
  onFile: (file: File) => Promise<void>
}>) {
  return (
    <label className="pill pill--lime file-picker" htmlFor={id}>
      <input
        id={id}
        className="visually-hidden"
        type="file"
        accept={accept}
        aria-label={label}
        onChange={(event) => readFirstFile(event, onFile)}
      />
      <span aria-hidden="true">{label}</span>
    </label>
  )
}

/** Ids of the file inputs; attachment chips move focus back to them after removal. */
export const PHOTO_INPUT_ID = 'photo-input'
export const VOICE_INPUT_ID = 'voice-input'

const LOCATION_LABELS: Record<LocationState['phase'], DictionaryKey> = {
  idle: 'useLocation',
  locating: 'locating',
  located: 'locationShared',
  unavailable: 'useLocation',
}

function LocationButton({ geolocation }: Readonly<{ geolocation: Workbench['geolocation'] }>) {
  const { t } = useLanguage()
  const { location } = geolocation
  const isExample = location.phase === 'located' && location.isExample
  const isLocating = location.phase === 'locating'
  return (
    <button
      type="button"
      className="pill pill--lime"
      onClick={isLocating ? undefined : geolocation.requestLocation}
      aria-pressed={location.phase === 'located' && !isExample}
      aria-disabled={isLocating}
    >
      {t(isExample ? 'exampleLocation' : LOCATION_LABELS[location.phase])}
    </button>
  )
}

export function InputTools({ workbench }: Readonly<{ workbench: Workbench }>) {
  const { t } = useLanguage()
  const { media } = workbench
  return (
    <div className="tool-row">
      <DictationButton dictation={workbench.dictation} />
      <FilePicker
        id={PHOTO_INPUT_ID}
        label={t('photoLabel')}
        accept="image/jpeg,image/png,image/webp,image/*"
        onFile={media.attachPhoto}
      />
      <FilePicker
        id={VOICE_INPUT_ID}
        label={t('voiceLabel')}
        accept="audio/*"
        onFile={media.attachVoiceNote}
      />
      <LocationButton geolocation={workbench.geolocation} />
    </div>
  )
}
