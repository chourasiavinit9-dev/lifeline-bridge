// Browser media helpers: base64 encoding, photo downscaling to JPEG, and the generated example prescription image.

const MAX_PHOTO_DIMENSION = 1600
const JPEG_QUALITY = 0.82
const EXAMPLE_IMAGE_WIDTH = 720
const EXAMPLE_LINE_HEIGHT = 56
const EXAMPLE_PADDING = 40
const EXAMPLE_FONT = '28px sans-serif'

/** Reads any Blob as base64 without the data-URL prefix. */
export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('canvas export failed'))),
      type,
      quality,
    )
  })
}

function create2dCanvas(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas 2d unavailable')
  return { canvas, context }
}

/** Shrinks a phone photo to at most 1600 px on its long side so it fits the upload limit. */
export async function downscalePhotoToJpeg(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_PHOTO_DIMENSION / Math.max(bitmap.width, bitmap.height))
  const { canvas, context } = create2dCanvas(
    Math.round(bitmap.width * scale),
    Math.round(bitmap.height * scale),
  )
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvasToBlob(canvas, 'image/jpeg', JPEG_QUALITY)
}

/** Draws a plain prescription on a canvas so the photo example works without shipping an image file. */
export async function renderExamplePrescription(lines: readonly string[]): Promise<Blob> {
  const height = EXAMPLE_PADDING * 2 + lines.length * EXAMPLE_LINE_HEIGHT
  const { canvas, context } = create2dCanvas(EXAMPLE_IMAGE_WIDTH, height)
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#14121f'
  context.font = EXAMPLE_FONT
  lines.forEach((line, index) =>
    context.fillText(line, EXAMPLE_PADDING, EXAMPLE_PADDING + (index + 1) * EXAMPLE_LINE_HEIGHT),
  )
  return canvasToBlob(canvas, 'image/png')
}
