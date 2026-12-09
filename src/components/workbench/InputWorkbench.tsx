'use client'
// The input workbench card: labelled text box, tool row, attachment chips, field errors and the submit button.
import type { SubmitEvent } from 'react'
import { InputTools, PHOTO_INPUT_ID, VOICE_INPUT_ID } from '@/components/workbench/InputTools'
import { useLanguage } from '@/hooks/useLanguage'
import type { Workbench } from '@/hooks/useWorkbench'
import type { DictationFailure } from '@/hooks/useDictation'
import type { LocationFailure } from '@/hooks/useGeolocation'
import { MAX_TEXT_CHARACTERS } from '@/lib/constants/limits'
import type { DictionaryKey } from '@/lib/i18n/dictionary'

type WorkbenchProps = Readonly<{ workbench: Workbench }>

interface ChipDetails {
  inputId: string
  label: string
  onRemove: () => void
}

/** The removed button disappears, so focus returns to the picker that can add a new file. */
function AttachmentChip({ chip }: Readonly<{ chip: ChipDetails }>) {
  const { t } = useLanguage()
  const removeAndRestoreFocus = () => {
    chip.onRemove()
    document.getElementById(chip.inputId)?.focus()
  }
  return (
    <li className="chip chip--lime">
      <span>{chip.label}</span>
      <button type="button" className="chip__remove" onClick={removeAndRestoreFocus}>
        {t('removeAttachment')} <span className="visually-hidden">{chip.label}</span>
      </button>
    </li>
  )
}

function AttachmentChips({ workbench }: WorkbenchProps) {
  const { t } = useLanguage()
  const { photo, voiceNote, clearPhoto, clearVoiceNote } = workbench.media
  const chips: ChipDetails[] = [
    ...(photo
      ? [{ inputId: PHOTO_INPUT_ID, label: t('photoAttached'), onRemove: clearPhoto }]
      : []),
    ...(voiceNote
      ? [{ inputId: VOICE_INPUT_ID, label: t('voiceAttached'), onRemove: clearVoiceNote }]
      : []),
  ]
  if (chips.length === 0) return null
  return (
    <ul className="chip-list">
      {chips.map((chip) => (
        <AttachmentChip key={chip.inputId} chip={chip} />
      ))}
    </ul>
  )
}

const LOCATION_FAILURE_MESSAGES: Record<LocationFailure, DictionaryKey> = {
  blocked: 'locationBlocked',
  noSignal: 'locationNoSignal',
  timedOut: 'locationTimedOut',
  unsupported: 'locationUnsupported',
}

const DICTATION_FAILURE_MESSAGES: Record<DictationFailure, DictionaryKey> = {
  blocked: 'dictationBlocked',
  noSpeech: 'dictationNoSpeech',
  noMicrophone: 'dictationNoMicrophone',
  offline: 'dictationOffline',
  failed: 'dictationFailed',
}

/** Why dictation or location did not work: an alert for dictation, a polite status for location. */
function PermissionMessages({ workbench }: WorkbenchProps) {
  const { t } = useLanguage()
  const { location } = workbench.geolocation
  const { failure } = workbench.dictation
  return (
    <>
      {failure && (
        <p role="alert" className="field-error">
          {t(DICTATION_FAILURE_MESSAGES[failure])}
        </p>
      )}
      <p className="field-note" role="status">
        {location.phase === 'unavailable' ? t(LOCATION_FAILURE_MESSAGES[location.reason]) : ''}
      </p>
    </>
  )
}

function WorkbenchStatus({ workbench }: WorkbenchProps) {
  const { t } = useLanguage()
  const { attachmentError } = workbench.media
  return (
    <>
      {attachmentError && (
        <p role="alert" className="field-error">
          {t(attachmentError)}
        </p>
      )}
      <PermissionMessages workbench={workbench} />
      <p className="field-note" aria-live="polite">
        {workbench.dictation.isListening ? t('dictating') : ''}
      </p>
    </>
  )
}

function SituationField({ workbench }: WorkbenchProps) {
  const { t } = useLanguage()
  return (
    <>
      <label htmlFor="situation-text" className="field-label">
        {t('textLabel')}
      </label>
      <textarea
        id="situation-text"
        className="text-field"
        rows={5}
        maxLength={MAX_TEXT_CHARACTERS}
        value={workbench.text}
        onChange={(event) => workbench.setText(event.target.value)}
        aria-describedby="bridge-hint"
      />
      <p id="bridge-hint" className="field-note">
        {t('textHint')}
      </p>
    </>
  )
}

function SubmitButton({ isBusy }: Readonly<{ isBusy: boolean }>) {
  const { t } = useLanguage()
  return (
    <button
      type="submit"
      className="pill pill--primary pill--glow workbench-submit"
      aria-disabled={isBusy}
    >
      {isBusy ? t('bridging') : t('bridgeIt')}
    </button>
  )
}

export function InputWorkbench({ workbench }: WorkbenchProps) {
  const { t } = useLanguage()
  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    // The busy button stays focusable, so a second press is ignored here rather than by `disabled`.
    if (workbench.bridgeState.phase !== 'loading') workbench.submit()
  }
  return (
    <section
      id="bridge"
      className="card card--workbench surface-violet"
      aria-labelledby="workbench-title"
    >
      <h2 id="workbench-title">{t('workbenchTitle')}</h2>
      <form className="workbench-form" onSubmit={handleSubmit} noValidate>
        <SituationField workbench={workbench} />
        <InputTools workbench={workbench} />
        <AttachmentChips workbench={workbench} />
        <WorkbenchStatus workbench={workbench} />
        <SubmitButton isBusy={workbench.bridgeState.phase === 'loading'} />
      </form>
    </section>
  )
}
