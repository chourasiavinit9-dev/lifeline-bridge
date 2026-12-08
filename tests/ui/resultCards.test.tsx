// Result cards: status, highlights, timeline and handoffs.
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HandoffPanel } from '@/components/results/HandoffPanel'
import { MessyToStructured } from '@/components/results/MessyToStructured'
import { ResultSection } from '@/components/results/ResultSection'
import { VerificationTimeline } from '@/components/results/VerificationTimeline'
import type { BridgeState } from '@/hooks/useBridge'
import type { Coordinates, PlanStatus } from '@/lib/types/bridgeTypes'
import { findAxeViolations, renderWithLanguage, stubJsonFetch } from '../support/renderWithLanguage'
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

describe('ResultSection', () => {
  it.each<[PlanStatus, string, boolean]>([
    ['emergency', 'Emergency', false],
    ['act', 'Verified', false],
    ['review', 'Caution', true],
    ['degraded', 'AI unavailable', true],
  ])(
    'shows the %s status as icon plus text with no axe violations',
    async (status, label, hasChip) => {
      const { container } = await renderResult(success(status))
      expect(screen.getByText(label)).toBeInTheDocument()
      expect(screen.queryByText('needs review') !== null).toBe(hasChip)
      expect(await findAxeViolations(container)).toEqual([])
    },
  )

  it('moves focus to the plan heading and announces it in the status region', async () => {
    await renderResult(success('emergency'))
    expect(screen.getByRole('heading', { name: 'Emergency: call 108 now' })).toHaveFocus()
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('Emergency: call 108 now')
  })

  it('offers a call pill that dials the rule’s number only for emergencies', async () => {
    await renderResult(success('emergency'))
    expect(screen.getByRole('link', { name: 'Call 108' })).toHaveAttribute('href', 'tel:108')
  })

  it('shows the loading pill in the live region and errors as an alert', async () => {
    const { rerender } = await renderResult({ phase: 'loading' })
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('Reading and verifying…')
    rerender(<ResultSection state={{ phase: 'error', errorKey: 'errorRateLimited' }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('call 112')
  })

  it('renders cited first aid and the cache note', async () => {
    await renderResult({
      phase: 'success',
      language: 'en',
      plan: buildEmergencyPlan({ isFromCache: true }),
    })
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
          isStale: false,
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
    await renderResult(success('act'), { latitude: 28.6, longitude: 77.2 })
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

  it('offers real map searches and call buttons when live nearby search fails', async () => {
    stubJsonFetch({
      '/api/nearby': {
        body: { isUnavailable: true, isFromCache: false, isStale: false, places: [] },
      },
    })
    const { container } = await renderResult(success('act'), {
      latitude: 28.6139,
      longitude: 77.209,
    })
    expect(await screen.findByText(/Live nearby search is busy/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'OpenStreetMap Hospitals' })).toHaveAttribute(
      'href',
      expect.stringContaining('openstreetmap.org/search?query=hospital#map=15/28.61390/77.20900'),
    )
    expect(screen.getByRole('link', { name: 'Google Maps Police stations' })).toHaveAttribute(
      'href',
      expect.stringContaining('google.com/maps/search/police%20station/@28.61390,77.20900'),
    )
    expect(screen.getByRole('link', { name: 'Call 108' })).toHaveAttribute('href', 'tel:108')
    expect(await findAxeViolations(container)).toEqual([])
  })

  it('offers the same fallback when nothing is found within 5 km', async () => {
    stubJsonFetch({
      '/api/nearby': {
        body: { isUnavailable: false, isFromCache: false, isStale: false, places: [] },
      },
    })
    await renderResult(success('act'), { latitude: 2, longitude: 2 })
    expect(await screen.findByText(/No places found within 5 km/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Google Maps Pharmacies' })).toBeInTheDocument()
  })

  it('says when places come from the last good search for this area', async () => {
    stubJsonFetch({
      '/api/nearby': {
        body: {
          isUnavailable: false,
          isFromCache: true,
          isStale: true,
          places: [
            {
              id: 'node-9',
              name: 'Old Clinic',
              category: 'clinic',
              distanceKm: 1.2,
              latitude: 3,
              longitude: 3,
              callNumber: '108',
              isOwnPhone: false,
              directionsUrl: 'https://www.openstreetmap.org/directions?route=b',
            },
          ],
        },
      },
    })
    await renderResult(success('act'), { latitude: 3, longitude: 3 })
    expect(await screen.findByText(/last results found for this area/)).toBeInTheDocument()
    expect(screen.getByText('Old Clinic', { selector: 'p' })).toBeInTheDocument()
  })

  it('asks for a location before searching nearby help', async () => {
    await renderResult(success('act'))
    expect(screen.getByText(/Share your location to see hospitals/)).toBeInTheDocument()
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
    expect(plan.evidence.length).toBeGreaterThan(0)
    for (const evidenceItem of plan.evidence) {
      expect(screen.getAllByText(evidenceItem.source).length).toBeGreaterThan(0)
    }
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
