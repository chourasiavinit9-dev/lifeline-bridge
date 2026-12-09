// Next.js config: static security headers, plus a fixed CSP for the files the per-request nonce CSP in src/proxy.ts skips.
import type { NextConfig } from 'next'

const ONE_YEAR_SECONDS = 31536000

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value:
      'camera=(), microphone=(self), geolocation=(self), payment=(), usb=(), interest-cohort=()',
  },
  { key: 'Strict-Transport-Security', value: `max-age=${ONE_YEAR_SECONDS}; includeSubDomains` },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
]

/**
 * The proxy gives every page a nonce-based Content-Security-Policy. The files it skips (scripts, icons,
 * the manifest and the service worker) get this fixed policy instead; it also limits what the service
 * worker may fetch to this origin.
 */
const STATIC_FILES_CSP =
  "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
const STATIC_FILES_OUTSIDE_PROXY = [
  '/_next/static/:path*',
  '/favicon.ico',
  '/icon.svg',
  '/manifest.webmanifest',
  '/sw.js',
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  headers: () =>
    Promise.resolve([
      { source: '/:path*', headers: securityHeaders },
      ...STATIC_FILES_OUTSIDE_PROXY.map((source) => ({
        source,
        headers: [{ key: 'Content-Security-Policy', value: STATIC_FILES_CSP }],
      })),
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ]),
}

export default nextConfig
