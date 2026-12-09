// The Listen button and SOS sharing.
import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ResultSection } from '@/components/results/ResultSection'
import { SosShareCard } from '@/components/results/SosShareCard'
import type { BridgeState } from '@/hooks/useBridge'
import type { Coordinates, PlanStatus } from '@/lib/types/bridgeTypes'
import { renderWithLanguage } from '../support/renderWithLanguage'
import { buildEmergencyPlan } from '../support/uiFixtures'

vi.mock('@/components/results/NearbyMap', () => ({
  default: ({ label }: { label: string }) => <div role="region" aria-label={label} />,
}))

const success = (status: PlanStatus): BridgeState => ({
  phase: 'success',
  language: 'en',
  plan: buildEmergencyPlan({ status }),
})

/** Renders the results region and, for a plan, waits for the lazily loaded plan cards. */
async function renderResult(state: BridgeState, location?: Coordinates) {
  const located = state.phase === 'success' && location ? { ...state, location } : state
  const view = renderWithLanguage(<ResultSection state={located} />)
  if (state.phase === 'success') await screen.findByRole('heading', { name: state.plan.headline })
  return view
}

describe('Listen button', () => {
  it('is hidden when speech synthesis is unsupported', async () => {
    await renderResult(success('act'))
    expect(screen.queryByRole('button', { name: 'Listen' })).not.toBeInTheDocument()
  })

  it('reads the plan aloud on request and can stop', async () => {
    const speak = vi.fn()
    const cancel = vi.fn()
    vi.stubGlobal('speechSynthesis', { speak, cancel })
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      function FakeUtterance(this: { text: string }, text: string) {
        this.text = text
      },
    )
    await renderResult(success('emergency'))
    await userEvent.click(screen.getByRole('button', { name: 'Listen' }))
    expect(speak).toHaveBeenCalledWith(
      expect.objectContaining({ text: expect.stringContaining('Sit them down') }),
    )
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveAttribute('aria-pressed', 'true')
    act(() => {
      speak.mock.calls[0]?.[0].onend()
    })
    expect(screen.getByRole('button', { name: 'Listen' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Listen' }))
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
    expect(cancel).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Listen' }))
    act(() => {
      speak.mock.calls.at(-1)?.[0].onerror()
    })
    expect(screen.getByRole('button', { name: 'Listen' })).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('SosShareCard', () => {
  it('builds WhatsApp and SMS links and copies the message', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    renderWithLanguage(
      <SosShareCard plan={buildEmergencyPlan()} location={{ latitude: 28.6, longitude: 77.2 }} />,
    )
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^https:\/\/wa\.me\/\?text=/),
    )
    expect(screen.getByRole('link', { name: 'SMS' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^sms:\?&body=/),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }))
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('openstreetmap.org'))
    expect(await screen.findByText('Copied')).toBeInTheDocument()
  })

  it('offers the native share sheet when available and tolerates cancel or copy failure', async () => {
    const share = vi.fn(() => Promise.reject(new Error('AbortError')))
    const writeText = vi.fn(() => Promise.reject(new Error('denied')))
    vi.stubGlobal('navigator', { ...navigator, share, clipboard: { writeText } })
    renderWithLanguage(<SosShareCard plan={buildEmergencyPlan()} location={undefined} />)
    await userEvent.click(screen.getByRole('button', { name: 'Share' }))
    expect(share).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }))
    expect(screen.queryByText('Copied')).not.toBeInTheDocument()
  })

  it('clears the copied note after two seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: () => Promise.resolve() } })
    renderWithLanguage(<SosShareCard plan={buildEmergencyPlan()} location={undefined} />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }))
    expect(await screen.findByText('Copied')).toBeInTheDocument()
    // The two-second timer starts in an effect; let it run before moving the clock.
    await act(() => vi.advanceTimersByTimeAsync(0))
    await act(() => vi.advanceTimersByTimeAsync(1000))
    expect(screen.getByText('Copied')).toBeInTheDocument()
    await act(() => vi.advanceTimersByTimeAsync(1100))
    expect(screen.queryByText('Copied')).not.toBeInTheDocument()
    vi.useRealTimers()
  })
})
