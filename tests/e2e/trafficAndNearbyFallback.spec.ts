// Traffic reports end to end, and the second nearby source when every Overpass mirror is down.
import { bridgeExample, bridgeText, expect, expectNoAxeViolations, test } from './support/appTest'

/** North of 60°N the fake Overpass fails but the fake Nominatim answers. */
const NOMINATIM_ONLY_AREA = { latitude: 64.15, longitude: -21.94 }

test('a traffic jam is checked against TomTom and gets route advice and a report', async ({
  page,
}) => {
  await page.goto('/')
  await bridgeExample(page, 'Traffic jam')
  const actions = page.getByRole('region', { name: 'Do this, in order' })
  await expect(actions).toContainText('Let emergency vehicles pass')
  await expect(actions).toContainText('Take another route')
  await expect(
    page.getByRole('link', { name: 'Plan another route in Google Maps' }),
  ).toHaveAttribute('href', /google\.com\/maps\/dir\/\?api=1&travelmode=driving&origin=19\.07600/)
  await expect(page.getByText('traffic jam (Test Flyover → Test Junction)').first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open311 report' })).toHaveAttribute(
    'href',
    /traffic_signal_or_jam/,
  )
  const routeLink = page.getByRole('link', { name: 'Plan another route in Google Maps' })
  // Layout height, so the card's entrance animation (a brief 0.98 scale) does not affect the measure.
  const height = await routeLink.evaluate((link) =>
    link instanceof HTMLElement ? link.offsetHeight : 0,
  )
  expect(height).toBeGreaterThanOrEqual(44)
  await expectNoAxeViolations(page)
})

test('nearby help comes from Nominatim when every Overpass mirror is down', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation(NOMINATIM_ONLY_AREA)
  await page.goto('/')
  await page.getByRole('button', { name: 'Use my location' }).click()
  await expect(page.getByRole('button', { name: 'Location shared' })).toBeVisible()
  await bridgeText(page, 'Bike accident, rider injured')
  await expect(page.locator('.place-card__name', { hasText: 'Backup Map Hospital' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Call 108 Backup Map Hospital' })).toHaveAttribute(
    'href',
    'tel:108',
  )
})
