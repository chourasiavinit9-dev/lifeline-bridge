import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HandoffPanel } from '@/components/results/HandoffPanel'
import { MessyToStructured } from '@/components/results/MessyToStructured'
import { ResultSection } from '@/components/results/ResultSection'
import { SosShareCard } from '@/components/results/SosShareCard'
import { VerificationTimeline } from '@/components/results/VerificationTimeline'
import type { BridgeState } from '@/hooks/useBridge'
import type { PlanStatus } from '@/lib/types/bridgeTypes'
import { findAxeViolations, renderWithLanguage, stubJsonFetch } from '../support/renderWithLanguage'
import { buildEmergencyPlan } from '../support/uiFixtures'

vi.mock('@/components/results/NearbyMap', () => ({
  default: ({ label }: { label: string }) => <div role="region" aria-label={label} />,
}))

const success = (status: PlanStatus): BridgeState => ({
  phase: 'success',
  plan: buildEmergencyPlan({ status }),
})

describe('ResultSection', () => {
  it.each<[PlanStatus, string, boolean]>([
    ['emergency', 'Emergency', false],
    ['act', 'Verified', false],
    ['review', 'Needs review', true],
    ['degraded', 'AI unavailable, needs review', true],
  ])(
    'shows the %s status as icon plus text with no axe violations',
    async (status, label, hasChip) => {
      const { container } = renderWithLanguage(
        <ResultSection state={success(status)} location={undefined} />,
      )
      expect(screen.getByText(label)).toBeInTheDocument()
      expect(screen.queryByText('needs review') !== null).toBe(hasChip)
      expect(await findAxeViolations(container)).toEqual([])
    },
  )

  it('moves focus to the plan heading and announces it in the status region', () => {
    renderWithLanguage(<ResultSection state={success('emergency')} location={undefined} />)
    expect(screen.getByRole('heading', { name: 'Emergency: call 108 now' })).toHaveFocus()
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('Emergency: call 108 now')
  })

  it('offers a call pill that dials the rule’s number only for emergencies', () => {
    renderWithLanguage(<ResultSection state={success('emergency')} location={undefined} />)
    expect(screen.getByRole('link', { name: 'Call 108' })).toHaveAttribute('href', 'tel:108')
  })

  it('shows the loading pill in the live region and errors as an alert', () => {
    const { rerender } = renderWithLanguage(
      <ResultSection state={{ phase: 'loading' }} location={undefined} />,
    )
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('Reading and verifying…')
    rerender(
      <ResultSection
        state={{ phase: 'error', errorKey: 'errorRateLimited' }}
        location={undefined}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('call 112')
  })

  it('renders cited first aid and the cache note', () => {
    renderWithLanguage(
      <ResultSection
        state={{ phase: 'success', plan: buildEmergencyPlan({ isFromCache: true }) }}
        location={undefined}
      />,
    )
    const firstAid = screen.getByRole('region', { name: 'First aid while help comes' })
    expect(
      within(firstAid).getByRole('link', { name: 'Indian Red Cross Society first-aid guidance' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Instant result from cache')).toBeInTheDocument()
  })

  it('lists nearby places with Directions and Call links once a location is known', async () => {
    stubJsonFetch({
      '/api/nearby': {
        body: {
          isUnavailable: false,
          isFromCache: false,
          places: [
            {
              id: 'node-1',
              name: 'City Hospital',
              category: 'hospital',
              distanceKm: 0.4,
              latitude: 28.61,
              longitude: 77.2,
              callNumber: '108',
              isOwnPhone: false,
              directionsUrl: 'https://www.openstreetmap.org/directions?route=a',
            },
          ],
        },
      },
    })
    renderWithLanguage(
      <ResultSection state={success('act')} location={{ latitude: 28.6, longitude: 77.2 }} />,
    )
    expect(screen.getByText('Searching OpenStreetMap…')).toBeInTheDocument()
    expect(await screen.findByText('City Hospital', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Directions City Hospital/ })).toHaveAttribute(
      'href',
      expect.stringContaining('openstreetmap.org'),
    )
    expect(screen.getByRole('link', { name: /Call 108 City Hospital/ })).toHaveAttribute(
      'href',
      'tel:108',
    )
    expect(await screen.findByRole('region', { name: 'Map of nearby help' })).toBeInTheDocument()
  })

  it('falls back to emergency-number guidance when nearby search fails or finds nothing', async () => {
    stubJsonFetch({
      '/api/nearby': { body: { isUnavailable: true, isFromCache: false, places: [] } },
    })
    const { unmount } = renderWithLanguage(
      <ResultSection state={success('act')} location={{ latitude: 1, longitude: 1 }} />,
    )
    expect(await screen.findByText(/Nearby search is unavailable/)).toBeInTheDocument()
    unmount()
    stubJsonFetch({
      '/api/nearby': { body: { isUnavailable: false, isFromCache: false, places: [] } },
    })
    renderWithLanguage(
      <ResultSection state={success('act')} location={{ latitude: 2, longitude: 2 }} />,
    )
    expect(await screen.findByText(/No places found within 5 km/)).toBeInTheDocument()
  })

  it('asks for a location before searching nearby help', () => {
    renderWithLanguage(<ResultSection state={success('act')} location={undefined} />)
    expect(screen.getByText(/Share your location to see hospitals/)).toBeInTheDocument()
  })
})

describe('Listen button', () => {
  it('is hidden when speech synthesis is unsupported', () => {
    renderWithLanguage(<ResultSection state={success('act')} location={undefined} />)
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
    renderWithLanguage(<ResultSection state={success('emergency')} location={undefined} />)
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
    act(() => {
      vi.advanceTimersByTime(2100)
    })
    expect(screen.queryByText('Copied')).not.toBeInTheDocument()
    vi.useRealTimers()
  })
})

describe('MessyToStructured', () => {
  it('highlights facts as labelled, focusable buttons that explain where each fact went', async () => {
    const { container } = renderWithLanguage(<MessyToStructured plan={buildEmergencyPlan()} />)
    const highlight = screen.getByRole('button', { name: 'Ecosprin 75 medicine' })
    await userEvent.tab()
    expect(screen.getAllByRole('button')[0]).toHaveFocus()
    fireEvent.focus(highlight)
    expect(screen.getByText(/Warf 5 mg \+ Ecosprin 75: bleeding risk/)).toBeInTheDocument()
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'chest pain symptom' }))
    expect(screen.getByText(/Possible heart attack/)).toBeInTheDocument()
    expect(await findAxeViolations(container)).toEqual([])
  })

  it('says when a highlighted fact is not mentioned by any source', () => {
    renderWithLanguage(<MessyToStructured plan={buildEmergencyPlan({ evidence: [] })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Warf 5 mg medicine' }))
    expect(
      screen.getByText('Listed in the plan; no source mentions it directly.'),
    ).toBeInTheDocument()
  })

  it('says when nothing could be matched', () => {
    renderWithLanguage(
      <MessyToStructured plan={buildEmergencyPlan({ sourceText: 'unrelated words' })} />,
    )
    expect(screen.getByText('No facts could be matched in the original text.')).toBeInTheDocument()
  })
})

describe('VerificationTimeline', () => {
  it('lists every step with pass or warning as text and every evidence source', async () => {
    const plan = buildEmergencyPlan()
    const { container } = renderWithLanguage(<VerificationTimeline plan={plan} />)
    const steps = screen.getAllByRole('listitem')
    expect(steps).toHaveLength(plan.ledger.length + plan.evidence.length)
    for (const item of plan.evidence)
      expect(screen.getAllByText(item.source).length).toBeGreaterThan(0)
    expect(screen.getAllByText('warning').length).toBeGreaterThan(0)
    expect(screen.getAllByText('pass').length).toBeGreaterThan(0)
    expect(
      screen.getByRole('link', { name: 'Curated interaction table (FDA labels via DailyMed)' }),
    ).toBeInTheDocument()
    expect(await findAxeViolations(container)).toEqual([])
  })
})

describe('HandoffPanel', () => {
  it('offers draft downloads and draws the clinician QR on request', async () => {
    renderWithLanguage(
      <HandoffPanel
        handoffs={{
          fhirBundleJson: '{"a":1}',
          capAlertXml: '<alert/>',
          open311Json: '{}',
          clinicianPacket: 'p.s',
        }}
      />,
    )
    expect(screen.getByRole('link', { name: 'FHIR R4 bundle' })).toHaveAttribute(
      'download',
      'lifeline-fhir-bundle.json',
    )
    expect(screen.getByRole('link', { name: 'CAP 1.2 alert' })).toHaveAttribute(
      'href',
      expect.stringContaining('data:application/xml'),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Show clinician QR' }))
    await waitFor(() =>
      expect(
        screen.getByRole('img', { name: 'Signed QR code for a clinician' }),
      ).toBeInTheDocument(),
    )
  })

  it('renders nothing without handoffs', () => {
    const { container } = renderWithLanguage(<HandoffPanel handoffs={{}} />)
    expect(container).toBeEmptyDOMElement()
  })
})
