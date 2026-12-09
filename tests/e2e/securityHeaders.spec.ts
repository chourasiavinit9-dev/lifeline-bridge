// The nonce CSP, hardening headers and no-store responses of the built app.
import { expect, test } from './support/appTest'

test.describe('security headers', () => {
  test('home page sends a nonce-based CSP and hardening headers', async ({ request }) => {
    const response = await request.get('/')
    const headers = response.headers()
    expect(headers['content-security-policy']).toMatch(
      /script-src 'self' 'nonce-[^']+' 'strict-dynamic'/,
    )
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
    expect(headers['x-frame-options']).toBe('DENY')
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
    expect(headers['permissions-policy']).toContain('microphone=(self)')
    expect(headers['permissions-policy']).not.toContain('*')
    expect(headers['x-powered-by']).toBeUndefined()
  })

  test('files the proxy skips get a fixed CSP, and pages keep only the nonce CSP', async ({
    request,
  }) => {
    for (const path of ['/sw.js', '/manifest.webmanifest', '/icon.svg']) {
      const policy = (await request.get(path)).headers()['content-security-policy']
      expect(policy, path).toBe(
        "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      )
    }
    const pagePolicy = (await request.get('/')).headers()['content-security-policy']
    expect(pagePolicy).toMatch(/'nonce-[^']+'/)
    expect(pagePolicy).not.toContain("base-uri 'none'")
  })

  test('health endpoint responds with no-store JSON', async ({ request }) => {
    const response = await request.get('/api/health')
    expect(response.status()).toBe(200)
    expect(response.headers()['cache-control']).toBe('no-store')
    expect(await response.json()).toMatchObject({ status: 'ok' })
  })
})
