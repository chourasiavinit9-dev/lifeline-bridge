// Next.js config: static security headers (the nonce CSP is set per request in src/proxy.ts).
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

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  headers: () =>
    Promise.resolve([
      { source: '/:path*', headers: securityHeaders },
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
