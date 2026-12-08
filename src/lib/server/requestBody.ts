// Reads request bodies with a hard byte cap and resolves the caller's client key for rate limiting.
import 'server-only'

export type BodyReadOutcome = { kind: 'ok'; text: string } | { kind: 'tooLarge' }

/** Streams the body and stops as soon as it passes maxBytes, so oversized uploads are never buffered. */
export async function readBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<BodyReadOutcome> {
  const declaredLength = Number(request.headers.get('content-length') ?? '0')
  if (declaredLength > maxBytes) return { kind: 'tooLarge' }
  if (!request.body) return { kind: 'ok', text: '' }
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let receivedBytes = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    receivedBytes += value.byteLength
    if (receivedBytes > maxBytes) {
      await reader.cancel()
      return { kind: 'tooLarge' }
    }
    chunks.push(value)
  }
  return { kind: 'ok', text: Buffer.concat(chunks).toString('utf8') }
}

/** Uses the platform-set forwarding header (Vercel overwrites it), falling back to a shared bucket. */
export function getClientKey(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for')
  const firstHop = forwardedFor?.split(',')[0]?.trim()
  return firstHop || request.headers.get('x-real-ip') || 'anonymous'
}
