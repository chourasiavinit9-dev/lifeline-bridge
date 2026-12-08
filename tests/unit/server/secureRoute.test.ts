// The route wrapper every API goes through.
import { z } from 'zod'
import { createRateLimiter } from '@/lib/server/rateLimiter'
import { secureRoute } from '@/lib/server/secureRoute'

const echoSchema = z.object({ name: z.string().min(1) })

function buildRoute(maxRequests = 5) {
  const rateLimiter = createRateLimiter({ routeName: 'test', maxRequests, windowMs: 60_000 })
  return secureRoute(
    { routeName: 'echo', inputSchema: echoSchema, rateLimiter, maxBodyBytes: 64 },
    (input) => Promise.resolve(Response.json({ greeting: `hi ${input.name}` })),
  )
}

function postJson(body: string, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/echo', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
  })
}

describe('secureRoute', () => {
  it('passes validated input to the handler', async () => {
    const response = await buildRoute()(postJson('{"name":"Asha"}'))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ greeting: 'hi Asha' })
  })

  it('rejects a non-JSON content type with 415', async () => {
    const response = await buildRoute()(
      postJson('{"name":"Asha"}', { 'content-type': 'text/plain' }),
    )
    expect(response.status).toBe(415)
    expect((await response.json()).error).toBe('UNSUPPORTED_MEDIA_TYPE')
  })

  it('rejects a missing content type with 415', async () => {
    const request = new Request('http://localhost/api/echo', { method: 'POST', body: '{}' })
    request.headers.delete('content-type')
    const response = await buildRoute()(request)
    expect(response.status).toBe(415)
  })

  it('rejects a body larger than the cap with 413', async () => {
    const response = await buildRoute()(postJson(JSON.stringify({ name: 'x'.repeat(100) })))
    expect(response.status).toBe(413)
    expect((await response.json()).error).toBe('PAYLOAD_TOO_LARGE')
  })

  it('rejects malformed JSON with 400 INVALID_JSON', async () => {
    const response = await buildRoute()(postJson('{"name":'))
    expect(response.status).toBe(400)
    expect((await response.json()).error).toBe('INVALID_JSON')
  })

  it('returns field-level issues when validation fails', async () => {
    const response = await buildRoute()(postJson('{"name":""}'))
    const body = await response.json()
    expect(response.status).toBe(400)
    expect(body.error).toBe('VALIDATION_FAILED')
    expect(body.issues[0].path).toBe('name')
  })

  it('returns 429 with Retry-After once the limit is exceeded', async () => {
    const route = buildRoute(1)
    await route(postJson('{"name":"a"}'))
    const response = await route(postJson('{"name":"a"}'))
    expect(response.status).toBe(429)
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0)
  })

  it('hides handler exceptions behind a generic 500', async () => {
    vi.spyOn(process.stderr, 'write').mockReturnValue(true)
    const rateLimiter = createRateLimiter({ routeName: 'test', maxRequests: 5, windowMs: 60_000 })
    const route = secureRoute(
      { routeName: 'boom', inputSchema: echoSchema, rateLimiter, maxBodyBytes: 64 },
      () => Promise.reject(new Error('database password is hunter2')),
    )
    const response = await route(postJson('{"name":"a"}'))
    const text = await response.text()
    expect(response.status).toBe(500)
    expect(text).not.toContain('hunter2')
    expect(JSON.parse(text).error).toBe('INTERNAL_ERROR')
  })

  it('validates GET query parameters with the same schema', async () => {
    const rateLimiter = createRateLimiter({ routeName: 'test', maxRequests: 5, windowMs: 60_000 })
    const route = secureRoute(
      { routeName: 'query', inputSchema: echoSchema, rateLimiter, maxBodyBytes: 64 },
      (input) => Promise.resolve(Response.json(input)),
    )
    const response = await route(new Request('http://localhost/api/q?name=Ravi'))
    expect(await response.json()).toEqual({ name: 'Ravi' })
  })
})
