'use client'
// Page footer: safety note and attribution.
import { useLanguage } from '@/hooks/useLanguage'

export function AppFooter() {
  const { t } = useLanguage()
  return (
    <footer className="app-footer">
      <p>{t('safetyBody')}</p>
      <p>{t('footerNote')}</p>
    </footer>
  )
}
