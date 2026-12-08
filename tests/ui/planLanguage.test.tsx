// A plan keeps its own language after the interface language changes: marked, spoken and shared in it.
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LifeLineApp } from '@/components/LifeLineApp'
import { OfflineEmergencyCard } from '@/components/offline/OfflineEmergencyCard'
import { renderWithLanguage, stubJsonFetch } from '../support/renderWithLanguage'
import { buildEmergencyPlan } from '../support/uiFixtures'

function stubSpeech() {
  const speak = vi.fn<(utterance: { lang: string }) => void>()
  vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn() })
  vi.stubGlobal('SpeechSynthesisUtterance', function FakeUtterance() {})
  return speak
}

describe('plan language', () => {
  it('keeps an English plan English for screen readers, Listen and the SOS after switching to Hindi', async () => {
    const speak = stubSpeech()
    const plan = buildEmergencyPlan()
    stubJsonFetch({ '/api/bridge': { body: plan } })
    const { container } = renderWithLanguage(<LifeLineApp />)
    await userEvent.type(screen.getByRole('textbox'), 'Dad has chest pain')
    await userEvent.click(screen.getAllByRole('button', { name: 'Bridge it' })[0] ?? document.body)
    const heading = await screen.findByRole('heading', { name: plan.headline })

    await userEvent.click(screen.getByRole('button', { name: 'हिन्दी' }))
    const listen = await screen.findByRole('button', { name: 'सुनें' })
    await userEvent.click(listen)

    expect(document.documentElement).toHaveAttribute('lang', 'hi')
    expect(heading).toHaveAttribute('lang', 'en')
    expect(container.querySelector('.card--actions ol')).toHaveAttribute('lang', 'en')
    expect(container.querySelector('.sos-message')).toHaveTextContent('SOS from LifeLine Bridge')
    expect(speak.mock.calls[0]?.[0].lang).toBe('en-IN')
  })

  it.each([
    ['आपातकाल: अभी 108 पर कॉल करें', 'hi'],
    ['Emergency: call 108 now', 'en'],
  ])('marks the saved plan “%s” as %s on the offline card', (headline, language) => {
    renderWithLanguage(<OfflineEmergencyCard lastPlan={buildEmergencyPlan({ headline })} />)
    expect(screen.getByText(headline)).toHaveAttribute('lang', language)
  })
})
