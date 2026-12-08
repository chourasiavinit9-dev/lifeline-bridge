// A plan keeps the location it was made with: later location changes never rewrite its SOS or nearby help.
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LifeLineApp } from '@/components/LifeLineApp'
import { renderWithLanguage, stubJsonFetch } from '../support/renderWithLanguage'
import { buildEmergencyPlan } from '../support/uiFixtures'

const PLACE_A = { latitude: 12.34567, longitude: 76.54321 }
const PLACE_B = { latitude: 22.5726, longitude: 88.3639 }

function stubDevicePosition() {
  const getCurrentPosition = vi.fn()
  vi.stubGlobal('navigator', { ...navigator, onLine: true, geolocation: { getCurrentPosition } })
  return (coords: typeof PLACE_A) =>
    getCurrentPosition.mockImplementation((onSuccess: (position: unknown) => void) =>
      onSuccess({ coords }),
    )
}

function parseSentBody(init: RequestInit | undefined): unknown {
  return typeof init?.body === 'string' ? JSON.parse(init.body) : null
}

function readNearbyBodies(fetchMock: ReturnType<typeof stubJsonFetch>): unknown[] {
  return fetchMock.mock.calls
    .filter(([url]) => url === '/api/nearby')
    .map(([, init]) => parseSentBody(init))
}

describe('plan location', () => {
  it('keeps place A in the SOS text, map links and nearby request after moving to B', async () => {
    const moveDeviceTo = stubDevicePosition()
    const fetchMock = stubJsonFetch({
      '/api/bridge': { body: buildEmergencyPlan() },
      '/api/nearby': {
        body: { places: [], isUnavailable: true, isFromCache: false, isStale: false },
      },
    })
    const { container } = renderWithLanguage(<LifeLineApp />)
    moveDeviceTo(PLACE_A)
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }))
    await userEvent.type(screen.getByRole('textbox'), 'Dad has chest pain')
    await userEvent.click(screen.getAllByRole('button', { name: 'Bridge it' })[0] ?? document.body)
    const mapLink = await screen.findByRole('link', { name: 'OpenStreetMap Hospitals' })

    moveDeviceTo(PLACE_B)
    await userEvent.click(screen.getByRole('button', { name: 'Location shared' }))
    await userEvent.click(screen.getByRole('button', { name: 'Flooding' }))

    await waitFor(() => expect(screen.getByRole('textbox')).not.toHaveValue('Dad has chest pain'))
    expect(container.querySelector('.sos-message')).toHaveTextContent('12.34567/76.54321')
    expect(mapLink).toHaveAttribute('href', expect.stringContaining('12.34567/76.54321'))
    expect(readNearbyBodies(fetchMock)).toEqual([PLACE_A])
  })

  it.each<[string, () => Promise<void>]>([
    ['typing their own words', () => userEvent.type(screen.getByRole('textbox'), ' my own')],
    [
      'picking an example without a location',
      () => userEvent.click(screen.getByRole('button', { name: 'Medicine list' })),
    ],
    [
      'attaching their own voice note',
      () =>
        userEvent.upload(
          screen.getByLabelText('Add voice note'),
          new File(['a'], 'n.ogg', { type: 'audio/ogg' }),
        ),
    ],
  ])('drops an example’s demo location on %s', async (_action, act) => {
    renderWithLanguage(<LifeLineApp />)
    await userEvent.click(screen.getByRole('button', { name: 'Flooding' }))
    expect(
      await screen.findByRole('button', { name: 'Example location · use mine' }),
    ).toHaveAttribute('aria-pressed', 'false')
    await act()
    expect(screen.getByRole('button', { name: 'Use my location' })).toBeInTheDocument()
  })

  it('keeps the person’s real location when they type or pick an example without one', async () => {
    stubDevicePosition()(PLACE_A)
    renderWithLanguage(<LifeLineApp />)
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }))
    await userEvent.type(screen.getByRole('textbox'), 'chest pain')
    await userEvent.click(screen.getByRole('button', { name: 'Medicine list' }))
    expect(screen.getByRole('button', { name: 'Location shared' })).toBeInTheDocument()
  })
})
