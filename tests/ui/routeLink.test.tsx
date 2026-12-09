// The route link shown with a traffic report: where it starts, and that other plans do not get it.
import { screen } from '@testing-library/react'
import { ActionList } from '@/components/results/ActionList'
import { buildFacts, buildPlan } from '../support/fixtures'
import { findAxeViolations, renderWithLanguage } from '../support/renderWithLanguage'

const trafficPlan = buildPlan({ facts: buildFacts({ civicEvents: ['traffic'] }) })
const routeLink = () => screen.queryByRole('link', { name: 'Plan another route in Google Maps' })

describe('route link', () => {
  it('opens Google Maps directions from where the plan was made', async () => {
    const view = renderWithLanguage(
      <ActionList plan={trafficPlan} location={{ latitude: 19.076, longitude: 72.8777 }} />,
    )
    const href = new URL(routeLink()?.getAttribute('href') ?? '')
    expect(href.origin + href.pathname).toBe('https://www.google.com/maps/dir/')
    expect(href.searchParams.get('origin')).toBe('19.07600,72.87770')
    expect(screen.getByText(/cannot be told to avoid one spot/)).toBeInTheDocument()
    expect(await findAxeViolations(view.container)).toEqual([])
  })

  it('lets Google Maps pick the start when no location was shared', () => {
    renderWithLanguage(<ActionList plan={trafficPlan} />)
    expect(routeLink()?.getAttribute('href')).toBe(
      'https://www.google.com/maps/dir/?api=1&travelmode=driving',
    )
  })

  it('is not offered for a plan without a traffic report', () => {
    renderWithLanguage(<ActionList plan={buildPlan()} />)
    expect(routeLink()).toBeNull()
  })
})
