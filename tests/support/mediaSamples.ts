// Tiny byte samples with real magic numbers, base64-encoded, for upload validation tests.
const toBase64 = (hex: string, padding = 16) =>
  Buffer.concat([Buffer.from(hex, 'hex'), Buffer.alloc(padding)]).toString('base64')
const asciiHex = (text: string) => Buffer.from(text, 'latin1').toString('hex')

export const MEDIA_SAMPLES = {
  jpeg: toBase64('ffd8ffe000104a464946'),
  png: toBase64('89504e470d0a1a0a'),
  webp: toBase64(`${asciiHex('RIFF')}00000000${asciiHex('WEBP')}`),
  webm: toBase64('1a45dfa3'),
  ogg: toBase64(asciiHex('OggS')),
  wav: toBase64(`${asciiHex('RIFF')}00000000${asciiHex('WAVE')}`),
  mp4: toBase64(`00000020${asciiHex('ftyp')}`),
  mp3Id3: toBase64(asciiHex('ID3')),
  mp3Frame: toBase64('fffb9064'),
  pdf: toBase64(asciiHex('%PDF-1.7')),
}
