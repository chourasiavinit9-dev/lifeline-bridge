// The "Pause animations" button: pressed state, effect on <html>, memory across visits and blocked storage.
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AppHeader } from '@/components/layout/AppHeader'
import { findAxeViolations, renderWithLanguage } from '../support/renderWithLanguage'

const pauseButton = () => screen.getByRole('button', { name: 'Pause animations' })

describe('MotionToggle', () => {
  it('pauses and resumes, marking the page and remembering the choice', async () => {
    const { container } = renderWithLanguage(<AppHeader />)
    expect(pauseButton()).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(pauseButton())
    expect(pauseButton()).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.dataset.motion).toBe('paused')
    expect(window.localStorage.getItem('lifeline:motion')).toBe('paused')
    expect(await findAxeViolations(container)).toEqual([])
    await userEvent.click(pauseButton())
    expect(document.documentElement.dataset.motion).toBe('running')
  })

  it('keeps working when storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    renderWithLanguage(<AppHeader />)
    await userEvent.click(pauseButton())
    expect(pauseButton()).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(pauseButton())
    expect(pauseButton()).toHaveAttribute('aria-pressed', 'false')
  })

  it('is labelled in Hindi', async () => {
    renderWithLanguage(<AppHeader />)
    await userEvent.click(screen.getByRole('button', { name: 'हिन्दी' }))
    expect(await screen.findByRole('button', { name: 'एनिमेशन रोकें' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'EN' }))
  })

  it('reads a saved pause on the next visit', async () => {
    vi.resetModules()
    window.localStorage.setItem('lifeline:motion', 'paused')
    const { createStoredPreference } = await import('@/lib/client/storedPreference')
    const preference = createStoredPreference('lifeline:motion', (stored) => stored ?? 'running')
    expect(preference.getSnapshot()).toBe('paused')
  })
})
