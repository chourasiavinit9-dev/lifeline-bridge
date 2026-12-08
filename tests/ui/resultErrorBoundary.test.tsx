// If showing a plan crashes, the person still gets one-tap emergency calls.
import { screen } from '@testing-library/react'
import { ResultSection } from '@/components/results/ResultSection'
import { findAxeViolations, renderWithLanguage } from '../support/renderWithLanguage'
import { buildEmergencyPlan } from '../support/uiFixtures'

vi.mock('@/components/results/PlanBento', () => ({
  PlanBento: () => {
    throw new Error('render failed')
  },
}))

describe('ResultErrorBoundary', () => {
  it('replaces a crashed plan with an alert and 112 and 108 call links', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { container } = renderWithLanguage(
      <ResultSection
        state={{ phase: 'success', plan: buildEmergencyPlan() }}
        location={undefined}
      />,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be shown')
    expect(screen.getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112')
    expect(screen.getByRole('link', { name: 'Call 108' })).toHaveAttribute('href', 'tel:108')
    expect(await findAxeViolations(container)).toEqual([])
  })
})
