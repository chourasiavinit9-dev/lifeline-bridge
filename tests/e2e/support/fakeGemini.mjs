// Fake Gemini generateContent endpoint for E2E: deterministic extractions keyed off the request contents.
// Markers in the user text: [overload] makes the first model return 503, [ai-down] makes every model fail.

const emptyFacts = {
  medicines: [],
  symptoms: [],
  conditions: [],
  civicEvents: [],
  places: [],
  claims: [],
}

const prescriptionText = 'Tab. Warfarin 5 mg once daily\nTab. Ecosprin 75 mg after lunch'
const voiceNoteText = 'My grandfather fainted and he is not breathing'

function readRequest(rawBody) {
  const body = JSON.parse(rawBody || '{}')
  const parts = body.contents?.[0]?.parts ?? []
  const text = parts.map((part) => part.text ?? '').join('\n')
  const mimeTypes = parts.map((part) => part.inlineData?.mimeType).filter(Boolean)
  return {
    text,
    hasImage: mimeTypes.some((type) => type.startsWith('image/')),
    hasAudio: mimeTypes.some((type) => type.startsWith('audio/')),
  }
}

const extraction = (mediaText, facts, confidence) => ({
  mediaText,
  facts: { ...emptyFacts, ...facts },
  confidence,
  isInjectionAttempt: false,
})

const IMAGE_EXTRACTION = extraction(
  prescriptionText,
  {
    medicines: ['Warfarin 5 mg', 'Ecosprin 75 mg'],
    summary: 'Prescription photo with two medicines.',
  },
  0.92,
)
const AUDIO_EXTRACTION = extraction(
  voiceNoteText,
  { symptoms: ['fainted', 'not breathing'], summary: 'Voice note about an unconscious person.' },
  0.9,
)

function buildTextExtraction(text) {
  const lower = text.toLowerCase()
  const medicines = ['Warf 5 mg', 'Ecosprin 75', 'Dolo 650'].filter((name) =>
    lower.includes(name.split(' ')[0].toLowerCase()),
  )
  const civicEvents = ['flood', 'heat', 'earthquake'].filter((event) => lower.includes(event))
  return extraction('', { medicines, civicEvents, summary: 'Situation described in text.' }, 0.88)
}

function buildExtraction({ text, hasImage, hasAudio }) {
  if (hasImage) return IMAGE_EXTRACTION
  if (hasAudio) return AUDIO_EXTRACTION
  return buildTextExtraction(text)
}

const geminiReply = (extraction) => ({
  status: 200,
  body: {
    candidates: [
      {
        content: { role: 'model', parts: [{ text: JSON.stringify(extraction) }] },
        finishReason: 'STOP',
      },
    ],
  },
})
const geminiError = (status, message) => ({
  status,
  body: { error: { code: status, message, status: 'UNAVAILABLE' } },
})

/** Handles POST /gemini/<version>/models/<model>:generateContent. */
export function handleGenerateContent({ pathname, rawBody }) {
  const model = pathname.split('/models/')[1]?.split(':')[0] ?? ''
  const request = readRequest(rawBody)
  if (request.text.includes('[ai-down]')) return geminiError(500, 'internal')
  if (request.text.includes('[overload]') && model === 'e2e-primary')
    return geminiError(503, 'The model is overloaded.')
  return geminiReply(buildExtraction(request))
}
