'use client'
// Holds the optional photo and voice note as base64, downscaling photos and size-checking voice notes first.
import { useCallback, useState } from 'react'
import {
  blobToBase64,
  downscalePhotoToJpeg,
  renderExamplePrescription,
} from '@/lib/client/mediaEncoding'
import { MAX_AUDIO_BYTES, MAX_IMAGE_BYTES } from '@/lib/constants/limits'
import type { DictionaryKey } from '@/lib/i18n/dictionary'

interface Attachment {
  base64: string
  fileName: string
}

type ReportError = (errorKey: DictionaryKey | null) => void

function usePhotoAttachment(reportError: ReportError) {
  const [photo, setPhoto] = useState<Attachment | null>(null)
  const attachPhoto = useCallback(
    async (file: File) => {
      reportError(null)
      try {
        const jpeg = await downscalePhotoToJpeg(file)
        if (jpeg.size > MAX_IMAGE_BYTES) throw new Error('photo too large')
        setPhoto({ base64: await blobToBase64(jpeg), fileName: file.name })
      } catch {
        reportError('errorMediaRejected')
      }
    },
    [reportError],
  )
  const attachExamplePhoto = useCallback(async () => {
    const { EXAMPLE_PRESCRIPTION_LINES } = await import('@/lib/constants/exampleTexts')
    const image = await renderExamplePrescription(EXAMPLE_PRESCRIPTION_LINES)
    setPhoto({ base64: await blobToBase64(image), fileName: 'example-prescription.png' })
  }, [])
  const clearPhoto = useCallback(() => setPhoto(null), [])
  return { photo, attachPhoto, attachExamplePhoto, clearPhoto }
}

function useVoiceNoteAttachment(reportError: ReportError) {
  const [voiceNote, setVoiceNote] = useState<Attachment | null>(null)
  const attachVoiceNote = useCallback(
    async (file: File) => {
      reportError(file.size > MAX_AUDIO_BYTES ? 'errorFileTooLarge' : null)
      if (file.size <= MAX_AUDIO_BYTES)
        setVoiceNote({ base64: await blobToBase64(file), fileName: file.name })
    },
    [reportError],
  )
  const clearVoiceNote = useCallback(() => setVoiceNote(null), [])
  return { voiceNote, attachVoiceNote, clearVoiceNote }
}

/** Photos are re-encoded as JPEG in the browser; the server still checks every file's magic bytes. */
export function useMediaAttachments() {
  const [attachmentError, setAttachmentError] = useState<DictionaryKey | null>(null)
  const photo = usePhotoAttachment(setAttachmentError)
  const voice = useVoiceNoteAttachment(setAttachmentError)
  return { ...photo, ...voice, attachmentError }
}
