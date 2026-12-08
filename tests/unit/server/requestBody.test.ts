// Body size limits and the client key used for rate limiting.
import { getClientKey, readBodyWithLimit } from '@/lib/server/requestBody'

describe('readBodyWithLimit', () => {
  it('returns the text when the body fits', async () => {
    const request = new Request('http://localhost', { method: 'POST', body: 'hello' })
    expect(await readBodyWithLimit(request, 10)).toEqual({ kind: 'ok', text: 'hello' })
  })

  it('refuses early when the declared length is too large', async () => {
    const request = new Request('http://localhost', {
      method: 'POST',
      body: 'hi',
      headers: { 'content-length': '999' },
    })
    expect(await readBodyWithLimit(request, 10)).toEqual({ kind: 'tooLarge' })
  })

  it('stops streaming once the real body passes the cap', async () => {
    const request = new Request('http://localhost', { method: 'POST', body: 'x'.repeat(50) })
    expect(await readBodyWithLimit(request, 10)).toEqual({ kind: 'tooLarge' })
  })

  it('treats a request without a body as empty text', async () => {
    const request = new Request('http://localhost', { method: 'POST' })
    expect(await readBodyWithLimit(request, 10)).toEqual({ kind: 'ok', text: '' })
  })
})

describe('getClientKey', () => {
  it('uses the first forwarded address', () => {
    const request = new Request('http://localhost', {
      headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' },
    })
    expect(getClientKey(request)).toBe('203.0.113.5')
  })

  it('falls back to x-real-ip, then to a shared bucket', () => {
    const withRealIp = new Request('http://localhost', { headers: { 'x-real-ip': '198.51.100.7' } })
    expect(getClientKey(withRealIp)).toBe('198.51.100.7')
    expect(getClientKey(new Request('http://localhost'))).toBe('anonymous')
  })
})
