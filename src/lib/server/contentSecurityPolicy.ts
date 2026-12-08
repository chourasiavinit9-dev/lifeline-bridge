// Builds the per-request Content-Security-Policy with a fresh script nonce.

/** Only map tiles are loaded from another origin; every API call goes through this app's server. */
export const MAP_TILE_ORIGIN = 'https://tile.openstreetmap.org'

/** Returns a strict, nonce-based CSP; development adds 'unsafe-eval' for React's dev tooling only. */
export function buildContentSecurityPolicy(nonce: string, isDevelopment: boolean): string {
  const scriptSources = [`'self'`, `'nonce-${nonce}'`, `'strict-dynamic'`]
  if (isDevelopment) scriptSources.push(`'unsafe-eval'`)
  const directives = [
    `default-src 'self'`,
    `script-src ${scriptSources.join(' ')}`,
    `style-src 'self' 'nonce-${nonce}'`,
    `img-src 'self' data: blob: ${MAP_TILE_ORIGIN}`,
    `font-src 'self'`,
    `connect-src 'self'`,
    `media-src 'self' blob:`,
    `worker-src 'self'`,
    `manifest-src 'self'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
  ]
  return directives.join('; ')
}
