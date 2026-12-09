// Busy buttons stay focusable (aria-disabled) and ignore further presses; a denied location is announced.
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LifeLineApp } from '@/components/LifeLineApp'
import { renderWithLanguage } from '../support/renderWithLanguage'

describe('busy buttons', () => {
  it('sends one request however often either "Bridge it" button is pressed while busy', async () => {
    const fetchMock = vi.fn(() => new Promise<Response>(() => undefined))
    vi.stubGlobal('fetch', fetchMock)
    renderWithLanguage(<LifeLineApp />)
    await userEvent.type(screen.getByRole('textbox'), 'chest pain')
    const [first] = screen.getAllByRole('button', { name: 'Bridge it' })
    await userEvent.click(first ?? document.body)

    const busy = await screen.findAllByRole('button', { name: 'Bridging…' })
    for (const button of busy) {
      expect(button).toHaveAttribute('aria-disabled', 'true')
      expect(button).toBeEnabled()
      await userEvent.click(button)
    }
    expect(busy).toHaveLength(2)
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
  })

  it('asks for the position once while locating, then announces a denial', async () => {
    const failure: { report?: (error: { code: number }) => void } = {}
    const getCurrentPosition = vi.fn(
      (_onSuccess: unknown, onError: (error: { code: number }) => void) => {
        failure.report = onError
      },
    )
    vi.stubGlobal('navigator', { ...navigator, onLine: true, geolocation: { getCurrentPosition } })
    renderWithLanguage(<LifeLineApp />)
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }))
    const locating = screen.getByRole('button', { name: 'Finding location…' })
    await userEvent.click(locating)
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(locating).toHaveAttribute('aria-disabled', 'true')

    act(() => failure.report?.({ code: 1 }))
    expect(
      screen
        .getAllByRole('status')
        .some((region) => region.textContent?.startsWith('Location not available')),
    ).toBe(true)
  })
})
