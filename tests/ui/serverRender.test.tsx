// What the server sends ignores browser features and stored choices; the browser applies them afterwards.
import { screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { LifeLineApp } from '@/components/LifeLineApp'
import { AppHeader } from '@/components/layout/AppHeader'
import { LanguageProvider } from '@/hooks/useLanguage'
import { renderWithLanguage } from '../support/renderWithLanguage'

function renderOnServer() {
  const html = renderToString(
    <LanguageProvider>
      <LifeLineApp />
    </LanguageProvider>,
  )
  return new DOMParser().parseFromString(html, 'text/html')
}

const findButton = (page: Document, name: string) =>
  [...page.querySelectorAll('button')].find((button) => button.textContent === name)

describe('server render', () => {
  it('shows no dictation button, offline card or saved pause, whatever the browser offers', () => {
    window.localStorage.setItem('lifeline:motion', 'paused')
    vi.stubGlobal('SpeechRecognition', function FakeRecognition() {})
    vi.stubGlobal('navigator', { ...navigator, onLine: false })

    const page = renderOnServer()

    expect(findButton(page, 'Pause animations')?.getAttribute('aria-pressed')).toBe('false')
    expect(findButton(page, 'Use my location')).toBeDefined()
    expect(findButton(page, 'Dictate')).toBeUndefined()
    expect(page.body.textContent).not.toContain('You are offline')
  })

  it('applies a pause saved on an earlier visit once it runs in the browser', () => {
    window.localStorage.setItem('lifeline:motion', 'paused')
    renderWithLanguage(<AppHeader />)
    expect(screen.getByRole('button', { name: 'Pause animations' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(document.documentElement.dataset.motion).toBe('paused')
  })
})
