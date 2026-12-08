// Web app manifest: makes LifeLine Bridge installable so the offline emergency card opens like an app.
import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'LifeLine Bridge',
    short_name: 'LifeLine',
    description:
      'Turn a messy emergency into verified, life-saving actions. Works offline for emergency numbers.',
    start_url: '/',
    display: 'standalone',
    background_color: '#E9ECEF',
    theme_color: '#7D39EB',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
    ],
  }
}
