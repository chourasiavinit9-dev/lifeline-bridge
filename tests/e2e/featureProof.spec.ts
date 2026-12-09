// Claimed features seen working in the built app: live civic sources, cache, handoffs, sharing and failure states.
import { bridgeExample, bridgeText, expect, expectNoAxeViolations, test } from './support/appTest'

const ONE_MEGABYTE = 1_048_576
const BRIDGE_LIMIT_PER_MINUTE = 10

const EXAMPLE_PILLS = [
  'Medicine list',
  'Voice (Hindi)',
  'Prescription photo',
  'Road accident',
  'Traffic jam',
  'Flooding',
  'Extreme heat',
  'Viral forward',
]

for (const pill of EXAMPLE_PILLS) {
  test(`the "${pill}" example becomes a plan with ranked actions`, async ({ page }) => {
    await page.goto('/')
    await bridgeExample(page, pill)
    const actions = page.getByRole('region', { name: 'Do this, in order' }).getByRole('listitem')
    await expect(actions.first()).toBeVisible()
  })
}

test('a viral forward is checked against published fact-checks', async ({ page }) => {
  await page.goto('/')
  await bridgeExample(page, 'Viral forward')
  await expect(page.getByText(/was rated “False” by Test Fact Desk/).first()).toBeVisible()
})

test('an earthquake report at a location is checked against the USGS feed', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 28.61, longitude: 77.21 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Use my location' }).click()
  await expect(page.getByRole('button', { name: 'Location shared' })).toBeVisible()
  await bridgeText(page, 'Strong earthquake tremor just now')
  await expect(page.getByText(/M4\.6 earthquake \d+ km away/).first()).toBeVisible()
})

test('the same request again is answered from the cache', async ({ page }) => {
  await page.goto('/')
  await bridgeText(page, 'Dolo 650 for fever, asking twice')
  await page.getByRole('button', { name: 'Bridge it' }).click()
  await expect(page.getByText('Instant result from cache')).toBeVisible()
})

test('a health plan shows the clinician QR and copies the SOS message', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await bridgeExample(page, 'Medicine list')
  await page.getByRole('button', { name: 'Show clinician QR' }).click()
  await expect(page.getByRole('img', { name: 'Signed QR code for a clinician' })).toBeVisible()
  const message = await page.locator('.sos-message').innerText()
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(page.getByText('Copied', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(message)
})

test('an oversized voice note is refused in the page, with an alert', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Add voice note').setInputFiles({
    name: 'long.webm',
    mimeType: 'audio/webm',
    buffer: Buffer.alloc(ONE_MEGABYTE + 1),
  })
  await expect(page.getByRole('alert').filter({ hasText: 'That file is too large.' })).toBeVisible()
  await expectNoAxeViolations(page)
})

test('an oversized request body gets a 413 without internals', async ({ request }) => {
  const response = await request.post('/api/bridge', {
    data: { text: 'a'.repeat(4 * ONE_MEGABYTE) },
  })
  expect(response.status()).toBe(413)
  expect(await response.text()).not.toMatch(/stack|node_modules/)
})

test('the eleventh request in a minute is limited and the page says what to do', async ({
  page,
}) => {
  await page.goto('/')
  for (let sent = 0; sent < BRIDGE_LIMIT_PER_MINUTE; sent += 1) {
    await page.request.post('/api/bridge', {
      data: { text: 'fever' },
      headers: { 'x-forwarded-for': '10.250.0.1' },
    })
  }
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': '10.250.0.1' })
  await page.getByLabel('Situation, symptoms, medicine list or forwarded message').fill('fever')
  await page.getByRole('button', { name: 'Bridge it' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Too many requests' })).toBeVisible()
})

test.describe('when the plan code cannot load', () => {
  /** The service worker would answer for the chunk, so it is blocked to simulate a failed download. */
  test.use({ serviceWorkers: 'block' })

  test('the call buttons take the plan’s place', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await page.route('**/_next/static/**/*.js', async (route) => {
      const response = await route.fetch()
      const isPlanChunk = (await response.text()).includes('result-grid')
      await (isPlanChunk ? route.abort() : route.fulfill({ response }))
    })
    await page.getByLabel('Situation, symptoms, medicine list or forwarded message').fill('fever')
    await page.getByRole('button', { name: 'Bridge it' }).click()
    const alert = page.getByRole('alert').filter({ hasText: 'The plan could not be shown' })
    await expect(alert.getByRole('link', { name: /112/ })).toHaveAttribute('href', 'tel:112')
    await expect(alert.getByRole('link', { name: /108/ })).toHaveAttribute('href', 'tel:108')
  })
})
