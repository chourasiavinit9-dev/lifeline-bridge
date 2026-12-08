// The main journeys through the page, from messy input to actions on screen.
import type { Page } from '@playwright/test'
import { bridgeExample, bridgeText, expect, test } from './support/appTest'

/** Draws a real, decodable JPEG in the browser (the app re-encodes photos with createImageBitmap). */
async function drawJpeg(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    canvas.getContext('2d')?.fillRect(0, 0, 32, 32)
    return canvas.toDataURL('image/jpeg')
  })
  return Buffer.from(dataUrl.split(',')[1] ?? '', 'base64')
}

const WEBM_BYTES = Buffer.concat([Buffer.from('1a45dfa3', 'hex'), Buffer.alloc(64)])

test.describe('core flows in the browser', () => {
  test('happy path: an example becomes a verified plan with focus on the result', async ({
    page,
  }) => {
    await page.goto('/')
    await bridgeExample(page, 'Medicine list')
    await expect(page.locator('#plan-heading')).toBeFocused()
    await expect(page.getByText('Do this, in order')).toBeVisible()
    await expect(page.getByText(/bleeding/).first()).toBeVisible()
  })

  test('AI-down path: the plan degrades to rules and says it needs review', async ({ page }) => {
    await page.goto('/')
    await bridgeText(page, '[ai-down] Taking warfarin and aspirin together')
    await expect(page.getByText('AI unavailable', { exact: true })).toBeVisible()
    await expect(page.getByText('needs review', { exact: true })).toBeVisible()
    await expect(page.locator('.safety-net')).toHaveText('If anyone is in danger, call 112.')
  })

  test('503 fallback: the timeline shows the backup model answered', async ({ page }) => {
    await page.goto('/')
    await bridgeText(page, '[overload] Taking Dolo 650 for fever')
    await expect(page.getByText(/e2e-backup/)).toBeVisible()
  })

  test('emergency: a red status card with a call pill and cited first aid', async ({ page }) => {
    await page.goto('/')
    await bridgeExample(page, 'Voice (Hindi)')
    await expect(page.getByText('Emergency', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Call 108' })).toHaveAttribute('href', 'tel:108')
    await expect(page.getByRole('heading', { name: 'First aid while help comes' })).toBeVisible()
  })

  test('photo upload: medicines read from the prescription are checked', async ({ page }) => {
    await page.goto('/')
    await page
      .getByLabel('Add photo')
      .setInputFiles({ name: 'rx.jpg', mimeType: 'image/jpeg', buffer: await drawJpeg(page) })
    await expect(page.getByRole('button', { name: 'Remove Photo attached' })).toBeVisible()
    await page.getByRole('button', { name: 'Bridge it' }).click()
    await expect(page.locator('.messy-text')).toContainText('Tab. Warfarin 5 mg')
  })

  test('voice note upload: an emergency heard in the audio is flagged', async ({ page }) => {
    await page.goto('/')
    await page
      .getByLabel('Add voice note')
      .setInputFiles({ name: 'note.webm', mimeType: 'audio/webm', buffer: WEBM_BYTES })
    await page.getByRole('button', { name: 'Bridge it' }).click()
    await expect(page.getByText('Emergency', { exact: true })).toBeVisible()
  })

  test('nearby help and SOS links for a location example', async ({ page }) => {
    await page.goto('/')
    await bridgeExample(page, 'Flooding')
    await expect(page.locator('.place-card__name', { hasText: 'Corner Pharmacy' })).toBeVisible()
    await expect(page.getByRole('link', { name: /Directions Corner Pharmacy/ })).toHaveAttribute(
      'href',
      /openstreetmap\.org\/directions/,
    )
    await expect(
      page.getByRole('link', { name: /Call \+911140001000 Test City Hospital/ }),
    ).toHaveAttribute('href', 'tel:+911140001000')
    await expect(page.getByRole('region', { name: 'Map of nearby help' })).toBeVisible()
    await expect(page.getByText('© OpenStreetMap', { exact: false }).first()).toBeVisible()
    const whatsapp = page.getByRole('link', { name: 'WhatsApp' })
    await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/\?text=.*openstreetmap\.org/)
    await expect(page.getByRole('link', { name: 'SMS' })).toHaveAttribute('href', /^sms:\?&body=/)
  })

  test('nearby fallback: real map searches and call buttons when every mirror is down', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['geolocation'])
    await context.setGeolocation({ latitude: -33.92, longitude: 18.42 })
    await page.goto('/')
    await page.getByRole('button', { name: 'Use my location' }).click()
    await expect(page.getByRole('button', { name: 'Location shared' })).toBeVisible()
    await bridgeText(page, 'Bike accident, rider injured')
    await expect(page.getByText(/Live nearby search is busy/)).toBeVisible()
    await expect(page.getByRole('link', { name: 'OpenStreetMap Hospitals' })).toHaveAttribute(
      'href',
      /openstreetmap\.org\/search\?query=hospital#map=15\/-33\.92000\/18\.42000/,
    )
    await expect(page.getByRole('link', { name: 'Call 108' })).toHaveAttribute('href', 'tel:108')
  })

  test('Hindi toggle switches the interface and html lang', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'हिन्दी' }).click()
    await expect(page.getByRole('heading', { name: 'बताइए क्या हो रहा है' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
  })
})

test.describe('demo features', () => {
  test('highlights are keyboard-focusable and explain where each fact went', async ({ page }) => {
    await page.goto('/')
    await bridgeExample(page, 'Medicine list')
    const highlight = page.getByRole('button', { name: 'Ecosprin 75 medicine' })
    await highlight.focus()
    await expect(highlight).toBeFocused()
    await expect(page.locator('#fact-detail')).toContainText('Ecosprin 75')
    await expect(page.locator('#fact-detail')).toContainText('DailyMed')
  })

  test('the verification timeline lists every evidence source', async ({ page }) => {
    await page.goto('/')
    const responsePromise = page.waitForResponse('**/api/bridge')
    await bridgeExample(page, 'Extreme heat')
    const plan = await (await responsePromise).json()
    const timeline = page.locator('.timeline')
    expect(plan.evidence.length).toBeGreaterThan(0)
    for (const evidenceItem of plan.evidence) {
      await expect(timeline).toContainText(evidenceItem.source)
    }
    await expect(timeline).toContainText('warning')
  })

  test('the Listen button appears when speech synthesis is supported', async ({ page }) => {
    await page.goto('/')
    await bridgeExample(page, 'Medicine list')
    await expect(page.getByRole('button', { name: 'Listen' })).toBeVisible()
  })

  test('the Listen button is hidden when speech synthesis is unsupported', async ({ page }) => {
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, 'speechSynthesis')
      Reflect.deleteProperty(window, 'SpeechSynthesisUtterance')
    })
    await page.goto('/')
    await bridgeExample(page, 'Medicine list')
    await expect(page.getByRole('button', { name: 'Listen' })).toHaveCount(0)
  })
})

test.describe('keyboard and offline', () => {
  test('keyboard only: skip link, type, submit and land on the plan', async ({ page }) => {
    await page.goto('/')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: /Skip to content/ })).toBeFocused()
    await page.keyboard.press('Enter')
    await page.getByLabel('Situation, symptoms, medicine list or forwarded message').focus()
    await page.keyboard.type('My father has chest pain')
    await page.getByRole('button', { name: 'Bridge it' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#plan-heading')).toBeFocused()
    await expect(page.locator('#plan-heading')).toHaveText('Emergency: call 108 now')
  })

  test('offline: the installed shell still shows emergency numbers and the last plan', async ({
    page,
    context,
  }) => {
    await page.goto('/')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await bridgeExample(page, 'Medicine list')
    await page.reload()
    await page.evaluate(() => navigator.serviceWorker.ready)
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('region', { name: 'You are offline' })).toBeVisible()
    await expect(page.getByRole('link', { name: '112 · All emergencies' })).toHaveAttribute(
      'href',
      'tel:112',
    )
    await expect(page.getByText('Your last plan')).toBeVisible()
    await context.setOffline(false)
  })
})
