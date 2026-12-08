'use client'
// The input workbench card: labelled text box, tool row, attachment chips, field errors and the submit button.
import type { SubmitEvent } from 'react'
import { InputTools } from '@/components/workbench/InputTools'
import { useLanguage } from '@/hooks/useLanguage'
import type { Workbench } from '@/hooks/useWorkbench'
import { MAX_TEXT_CHARACTERS } from '@/lib/constants/limits'

type WorkbenchProps = Readonly<{ workbench: Workbench }>

function AttachmentChips({ workbench }: WorkbenchProps) {
  const { t } = useLanguage()
  const { photo, voiceNote, clearPhoto, clearVoiceNote } = workbench.media
  const chips = [
    ...(photo ? [{ id: 'photo', label: t('photoAttached'), onRemove: clearPhoto }] : []),
    ...(voiceNote ? [{ id: 'voice', label: t('voiceAttached'), onRemove: clearVoiceNote }] : []),
  ]
  if (chips.length === 0) return null
  return (
    <ul className="chip-list">
      {chips.map((chip) => (
        <li key={chip.id} className="chip chip--lime">
          <span>{chip.label}</span>
          <button type="button" className="chip__remove" onClick={chip.onRemove}>
            {t('removeAttachment')} <span className="visually-hidden">{chip.label}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function WorkbenchStatus({ workbench }: WorkbenchProps) {
  const { t } = useLanguage()
  const { attachmentError } = workbench.media
  const isLocationUnavailable = workbench.geolocation.location.phase === 'unavailable'
  return (
    <>
      {attachmentError && (
        <p role="alert" className="field-error">
          {t(attachmentError)}
        </p>
      )}
      {isLocationUnavailable && <p className="field-note">{t('locationDenied')}</p>}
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
      disabled={isBusy}
    >
      {isBusy ? t('bridging') : t('bridgeIt')}
    </button>
  )
}

export function InputWorkbench({ workbench }: WorkbenchProps) {
  const { t } = useLanguage()
  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    workbench.submit()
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
