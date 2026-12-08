// Validates uploaded photos and voice notes by decoded size and magic bytes; the declared type is never trusted.
import 'server-only'
import { MAX_AUDIO_BYTES, MAX_IMAGE_BYTES } from '@/lib/constants/limits'

export type MediaKind = 'image' | 'audio'

export interface ValidatedMedia {
  kind: MediaKind
  mimeType: string
  base64: string
  byteLength: number
}

type MediaValidationOutcome =
  | { kind: 'ok'; media: ValidatedMedia }
  | { kind: 'rejected'; reason: 'tooLarge' | 'unsupportedType' }

/** One byte pattern at a fixed offset, written as hex so the table stays readable. */
interface BytePattern {
  offset: number
  hex: string
}

interface MagicSignature {
  mimeType: string
  kind: MediaKind
  /** The file matches when every pattern in at least one group matches. */
  anyOf: BytePattern[][]
}

const START = 0
const RIFF_FORMAT_OFFSET = 8
const FTYP_OFFSET = 4
const asciiHex = (text: string) => Buffer.from(text, 'latin1').toString('hex')
const RIFF = { offset: START, hex: asciiHex('RIFF') }

const SIGNATURES: readonly MagicSignature[] = [
  { mimeType: 'image/jpeg', kind: 'image', anyOf: [[{ offset: START, hex: 'ffd8ff' }]] },
  { mimeType: 'image/png', kind: 'image', anyOf: [[{ offset: START, hex: '89504e470d0a1a0a' }]] },
  {
    mimeType: 'image/webp',
    kind: 'image',
    anyOf: [[RIFF, { offset: RIFF_FORMAT_OFFSET, hex: asciiHex('WEBP') }]],
  },
  { mimeType: 'audio/webm', kind: 'audio', anyOf: [[{ offset: START, hex: '1a45dfa3' }]] },
  { mimeType: 'audio/ogg', kind: 'audio', anyOf: [[{ offset: START, hex: asciiHex('OggS') }]] },
  {
    mimeType: 'audio/wav',
    kind: 'audio',
    anyOf: [[RIFF, { offset: RIFF_FORMAT_OFFSET, hex: asciiHex('WAVE') }]],
  },
  {
    mimeType: 'audio/mp4',
    kind: 'audio',
    anyOf: [[{ offset: FTYP_OFFSET, hex: asciiHex('ftyp') }]],
  },
  {
    mimeType: 'audio/mpeg',
    kind: 'audio',
    anyOf: [
      [{ offset: START, hex: asciiHex('ID3') }],
      ...['fffb', 'fff3', 'fff2'].map((hex) => [{ offset: START, hex }]),
    ],
  },
]

const MAX_BYTES: Record<MediaKind, number> = { image: MAX_IMAGE_BYTES, audio: MAX_AUDIO_BYTES }

function matchesPattern(bytes: Buffer, pattern: BytePattern): boolean {
  const expected = Buffer.from(pattern.hex, 'hex')
  return bytes.subarray(pattern.offset, pattern.offset + expected.length).equals(expected)
}

function matchesSignature(bytes: Buffer, signature: MagicSignature): boolean {
  return signature.anyOf.some((group) => group.every((pattern) => matchesPattern(bytes, pattern)))
}

/** Decodes base64 media and accepts it only if its real bytes match a supported type of the expected kind. */
export function validateMedia(base64: string, expectedKind: MediaKind): MediaValidationOutcome {
  const bytes = Buffer.from(base64, 'base64')
  if (bytes.byteLength > MAX_BYTES[expectedKind]) return { kind: 'rejected', reason: 'tooLarge' }
  const signature = SIGNATURES.find(
    (candidate) => candidate.kind === expectedKind && matchesSignature(bytes, candidate),
  )
  if (!signature) return { kind: 'rejected', reason: 'unsupportedType' }
  return {
    kind: 'ok',
    media: {
      kind: expectedKind,
      mimeType: signature.mimeType,
      base64,
      byteLength: bytes.byteLength,
    },
  }
}
