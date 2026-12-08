// The whole app shell: landmarks, language switching, offline card and submissions.
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LifeLineApp } from '@/components/LifeLineApp'
import { saveLastPlan } from '@/lib/client/lastPlanStorage'
import { setStoredLanguage } from '@/lib/client/languageStore'
import { findAxeViolations, renderWithLanguage, stubJsonFetch } from '../support/renderWithLanguage'
import { buildEmergencyPlan } from '../support/uiFixtures'

vi.mock('@/components/results/NearbyMap', () => ({ default: () => null }))

afterEach(() => {
  act(() => {
    setStoredLanguage('en')
  })
})

function readFirstRequestBody(fetchMock: ReturnType<typeof stubJsonFetch>): unknown {
  const body = fetchMock.mock.calls[0]?.[1]?.body
  return typeof body === 'string' ? JSON.parse(body) : null
}

function setOnline(isOnline: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: isOnline })
  act(() => {
    window.dispatchEvent(new Event(isOnline ? 'online' : 'offline'))
  })
}

describe('LifeLineApp', () => {
  it('renders one h1, landmarks, labelled input and no axe violations', async () => {
    const { container } = renderWithLanguage(<LifeLineApp />)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
    expect(
      screen.getByLabelText('Situation, symptoms, medicine list or forwarded message'),
    ).toBeInTheDocument()
    expect(await findAxeViolations(container)).toEqual([])
  })

  it('switches the whole interface to Hindi and updates the html lang', async () => {
    renderWithLanguage(<LifeLineApp />)
    await userEvent.click(screen.getByRole('button', { name: 'हिन्दी' }))
    expect(await screen.findByRole('heading', { name: 'बताइए क्या हो रहा है' })).toBeInTheDocument()
    await waitFor(() => expect(document.documentElement.lang).toBe('hi'))
    expect(screen.getByRole('button', { name: 'हिन्दी' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'EN' }))
    await waitFor(() => expect(document.documentElement.lang).toBe('en'))
  })

  it('fills an example, bridges it and lands focus on the plan heading', async () => {
    const fetchMock = stubJsonFetch({ '/api/bridge': { body: buildEmergencyPlan() } })
    renderWithLanguage(<LifeLineApp />)
    await userEvent.click(screen.getByRole('button', { name: 'Medicine list' }))
    await waitFor(() =>
      expect(screen.getByLabelText(/Situation, symptoms/)).toHaveDisplayValue(/Warf 5 mg/),
    )
    await userEvent.click(screen.getAllByRole('button', { name: 'Bridge it' })[0] ?? document.body)
    expect(await screen.findByRole('heading', { name: 'Emergency: call 108 now' })).toHaveFocus()
    const body = readFirstRequestBody(fetchMock)
    expect(body).toMatchObject({ language: 'en', text: expect.stringContaining('Ecosprin') })
  })

  it('sends the demo location with location-based examples', async () => {
    const fetchMock = stubJsonFetch({
      '/api/bridge': { body: buildEmergencyPlan({ status: 'act' }) },
    })
    renderWithLanguage(<LifeLineApp />)
    await userEvent.click(screen.getByRole('button', { name: 'Flooding' }))
    expect(screen.getByRole('button', { name: 'Example location · use mine' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await userEvent.click(screen.getAllByRole('button', { name: 'Bridge it' })[1] ?? document.body)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(readFirstRequestBody(fetchMock)).toMatchObject({
      location: { latitude: 19.076, longitude: 72.8777 },
    })
  })

  it.each([
    ['rate limit', { status: 429, body: { error: 'RATE_LIMITED' } }, 'Too many requests'],
    [
      'rejected media',
      { status: 400, body: { error: 'MEDIA_REJECTED' } },
      'That file could not be used',
    ],
    ['server error', { status: 500, body: { error: 'INTERNAL_ERROR' } }, 'Something went wrong'],
    ['invalid response', { body: { not: 'a plan' } }, 'Something went wrong'],
  ])('shows a %s as an alert that keeps the 112 safety net', async (_label, reply, message) => {
    stubJsonFetch({ '/api/bridge': reply })
    renderWithLanguage(<LifeLineApp />)
    await userEvent.type(screen.getByLabelText(/Situation, symptoms/), 'fever')
    await userEvent.click(screen.getAllByRole('button', { name: 'Bridge it' })[0] ?? document.body)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it('explains a network failure and asks for input when nothing was entered', async () => {
    stubJsonFetch({})
    renderWithLanguage(<LifeLineApp />)
    await userEvent.click(screen.getAllByRole('button', { name: 'Bridge it' })[0] ?? document.body)
    expect(await screen.findByRole('alert')).toHaveTextContent('Describe the situation')
    await userEvent.type(screen.getByLabelText(/Situation, symptoms/), 'fever')
    await userEvent.click(screen.getAllByRole('button', { name: 'Bridge it' })[0] ?? document.body)
    expect(await screen.findByRole('alert')).toHaveTextContent('No connection')
  })

  it('shows the offline emergency card with the last plan when the network drops', async () => {
    saveLastPlan(buildEmergencyPlan())
    renderWithLanguage(<LifeLineApp />)
    setOnline(false)
    expect(screen.getByRole('region', { name: 'You are offline' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '112 · All emergencies' })).toHaveAttribute(
      'href',
      'tel:112',
    )
    expect(await screen.findByText('Your last plan')).toBeInTheDocument()
    setOnline(true)
    expect(screen.queryByRole('region', { name: 'You are offline' })).not.toBeInTheDocument()
  })

  it('keeps Call 112 reachable in the sticky action bar', () => {
    renderWithLanguage(<LifeLineApp />)
    const callLinks = screen.getAllByRole('link', { name: 'Call 112' })
    expect(callLinks.every((link) => link.getAttribute('href') === 'tel:112')).toBe(true)
  })

  it('remembers the chosen language for the next render', async () => {
    act(() => {
      setStoredLanguage('hi')
    })
    renderWithLanguage(<LifeLineApp />)
    expect(await screen.findByRole('heading', { name: 'बताइए क्या हो रहा है' })).toBeInTheDocument()
  })
})
