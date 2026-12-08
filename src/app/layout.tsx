// Root layout: html language, skip link, global styles and the page landmark shell.
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import '@/styles/tokens.css'
import '@/styles/base.css'
import '@/styles/layout.css'
import '@/styles/components.css'
import '@/styles/pills.css'
import '@/styles/forms.css'
import '@/styles/results.css'
import '@/styles/nearby.css'
import '@/styles/motion.css'
import '@/styles/responsive.css'

export const metadata: Metadata = {
  title: 'LifeLine Bridge',
  description: 'Turn a messy emergency into verified, life-saving actions.',
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#7D39EB',
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content / मुख्य सामग्री पर जाएं
        </a>
        {children}
      </body>
    </html>
  )
}
