// The Content-Security-Policy builder.
import { MAP_TILE_ORIGIN } from '@/lib/constants/mapTiles'
import { buildContentSecurityPolicy } from '@/lib/security/contentSecurityPolicy'

describe('buildContentSecurityPolicy', () => {
  it('uses the nonce and strict-dynamic for scripts in production', () => {
    const policy = buildContentSecurityPolicy('abc123', false)
    expect(policy).toContain(`script-src 'self' 'nonce-abc123' 'strict-dynamic'`)
    expect(policy).not.toContain('unsafe-eval')
    expect(policy).not.toContain('unsafe-inline')
  })

  it('allows only the map tile host as an external image origin', () => {
    const policy = buildContentSecurityPolicy('n', false)
    expect(policy).toContain(`img-src 'self' data: blob: ${MAP_TILE_ORIGIN}`)
    expect(policy).toContain(`connect-src 'self'`)
    expect(policy).toContain(`frame-ancestors 'none'`)
    expect(policy).toContain(`object-src 'none'`)
  })

  it('adds unsafe-eval only in development', () => {
    expect(buildContentSecurityPolicy('n', true)).toContain(`'unsafe-eval'`)
  })
})
