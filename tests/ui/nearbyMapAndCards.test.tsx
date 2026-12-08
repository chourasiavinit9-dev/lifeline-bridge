// The nearby map and the example pills.
import { render, screen } from '@testing-library/react'
import NearbyMap from '@/components/results/NearbyMap'
import { ExamplePills } from '@/components/workbench/ExamplePills'
import { EXAMPLE_INPUTS } from '@/lib/constants/examples'
import { renderWithLanguage } from '../support/renderWithLanguage'

const leafletCalls = vi.hoisted(() => ({ markers: 0, removed: 0, tiles: new Array<string>() }))

vi.mock('leaflet', () => {
  const chain = { addTo: () => chain, bindTooltip: () => chain }
  return {
    map: () => ({ setView: () => ({ remove: () => (leafletCalls.removed += 1) }) }),
    tileLayer: (url: string) => {
      leafletCalls.tiles.push(url)
      return chain
    },
    circleMarker: () => {
      leafletCalls.markers += 1
      return chain
    },
  }
})

describe('NearbyMap', () => {
  it('draws OpenStreetMap tiles, the origin and each place, and cleans up on unmount', () => {
    const place = {
      id: 'n1',
      name: 'Clinic',
      category: 'clinic' as const,
      distanceKm: 1,
      latitude: 1,
      longitude: 1,
      callNumber: '108',
      isOwnPhone: false,
      directionsUrl: 'https://www.openstreetmap.org/directions',
    }
    const { unmount } = render(
      <NearbyMap origin={{ latitude: 1, longitude: 1 }} places={[place]} label="Map" />,
    )
    expect(screen.getByRole('region', { name: 'Map' })).toBeInTheDocument()
    expect(leafletCalls.tiles[0]).toBe('https://tile.openstreetmap.org/{z}/{x}/{y}.png')
    expect(leafletCalls.markers).toBe(2)
    unmount()
    expect(leafletCalls.removed).toBe(1)
  })
})

describe('ExamplePills', () => {
  it('offers one pill per example and passes the chosen example back', () => {
    const onPick = vi.fn()
    renderWithLanguage(<ExamplePills onPick={onPick} />)
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(EXAMPLE_INPUTS.length)
    buttons[2]?.click()
    expect(onPick).toHaveBeenCalledWith(EXAMPLE_INPUTS[2])
  })
})
