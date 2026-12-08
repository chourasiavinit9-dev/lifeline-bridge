// A plan on screen keeps the location it was made with, whatever happens to the current location afterwards.
import { bridgeText, expect, test } from './support/appTest'

/** South of 30°S the fake Overpass fails, so the plan also shows map-search links built from its location. */
const PLACE_A = { latitude: -33.92, longitude: 18.42 }
const PLACE_B = { latitude: 22.5726, longitude: 88.3639 }

test('SOS, map links and nearby requests stay at A after moving to B', async ({
  page,
  context,
}) => {
  const nearbyRequests: unknown[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/api/nearby')) nearbyRequests.push(request.postDataJSON())
  })
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation(PLACE_A)
  await page.goto('/')
  await page.getByRole('button', { name: 'Use my location' }).click()
  await expect(page.getByRole('button', { name: 'Location shared' })).toBeVisible()
  await bridgeText(page, 'Bike accident, rider injured')
  const mapLink = page.getByRole('link', { name: 'OpenStreetMap Hospitals' })
  await expect(mapLink).toHaveAttribute('href', /-33\.92000\/18\.42000/)

  await context.setGeolocation(PLACE_B)
  await page.getByRole('button', { name: 'Location shared' }).click()
  await page.getByRole('button', { name: 'Extreme heat' }).click()
  await expect(
    page.getByLabel('Situation, symptoms, medicine list or forwarded message'),
  ).toHaveValue(/heat|°/i)

  await expect(page.locator('.sos-message')).toContainText('-33.92000/18.42000')
  await expect(mapLink).toHaveAttribute('href', /-33\.92000\/18\.42000/)
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', /-33\.92000/)
  expect(nearbyRequests).toEqual([PLACE_A])
})
