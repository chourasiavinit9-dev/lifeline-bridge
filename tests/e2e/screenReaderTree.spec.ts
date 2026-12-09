// What a screen reader is given, row by row of the ACCESSIBILITY.md checklist, read from Chrome's accessibility tree.
// It cannot hear a real screen reader; it checks names, roles, states, live regions and focus that every reader uses.
import { bridgeExample, bridgeText, expect, test } from './support/appTest'

const TEXT_BOX = 'Situation, symptoms, medicine list or forwarded message'

test.describe('screen-reader checklist, as the accessibility tree', () => {
  test('rows 1–4: skip link first, landmarks, labelled text box, examples fill it', async ({
    page,
  }) => {
    await page.goto('/')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: /^Skip to content/ })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('main')).toBeFocused()

    await expect(page.locator('body')).toMatchAriaSnapshot(`
      - banner:
        - navigation "Sections"
      - main
      - contentinfo
    `)
    const textBox = page.getByRole('textbox', { name: TEXT_BOX })
    await expect(textBox).toHaveAccessibleDescription(/Do not include names/)
    await expect(page.locator('body')).toMatchAriaSnapshot(`
      - button "Add photo"
      - button "Add voice note"
    `)
    const toolNames = await page.locator('.tool-row').ariaSnapshot()
    expect(toolNames.match(/Add photo/g)).toHaveLength(1)
    expect(toolNames.match(/Add voice note/g)).toHaveLength(1)

    await page.getByRole('button', { name: 'Medicine list', exact: true }).click()
    await expect(textBox).not.toHaveValue('')
  })

  test('rows 5–7: loading is announced without moving focus, then focus lands on the headline', async ({
    page,
  }) => {
    await page.route('**/api/bridge', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800))
      await route.continue()
    })
    await page.goto('/')
    await page.getByRole('textbox', { name: TEXT_BOX }).fill('My father has chest pain')
    const bridgeIt = page.getByRole('button', { name: 'Bridge it' })
    await bridgeIt.click()
    const loading = page.getByRole('status').filter({ hasText: 'Reading and verifying…' })
    await expect(loading).toHaveAttribute('aria-live', 'polite')
    // While busy the same button reads "Bridging…"; focus must stay on it, not jump to the result.
    await expect(page.getByRole('button', { name: 'Bridging…' })).toBeFocused()

    const headline = page.locator('#plan-heading')
    await expect(headline).toHaveText(/^Emergency/)
    await expect(headline).toBeFocused()
    await expect(page.locator('.card--status')).toContainText('Emergency')
  })

  test('rows 8–9: highlights read "fact, kind" with an announced detail; timeline steps read outcome and source', async ({
    page,
  }) => {
    await page.goto('/')
    await bridgeExample(page, 'Medicine list')
    await expect(page.locator('.card--status')).toContainText('Verified')
    const highlight = page.getByRole('button', { name: 'Ecosprin 75 medicine' })
    await highlight.focus()
    const detail = page.locator('#fact-detail')
    await expect(detail).toHaveAttribute('aria-live', 'polite')
    await expect(detail).toContainText('Ecosprin 75')

    const steps = page
      .getByRole('region', { name: 'Why should I trust this?' })
      .getByRole('listitem')
    expect(await steps.count()).toBeGreaterThan(3)
    for (const step of await steps.all()) {
      await expect(step).toContainText(/^\s*(pass|warning)/)
      await expect(step).toContainText('Source:')
    }
  })

  test('row 10: nearby links name the action and the place; fallback links name the map and place type', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['geolocation'])
    await page.goto('/')
    await bridgeExample(page, 'Flooding')
    await expect(page.getByRole('link', { name: 'Directions Test City Hospital' })).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Call +911140001000 Test City Hospital' }),
    ).toBeVisible()

    await context.setGeolocation({ latitude: -45, longitude: 170 })
    await page.reload()
    await page.getByRole('button', { name: 'Use my location' }).click()
    await expect(page.getByRole('button', { name: 'Location shared' })).toBeVisible()
    await bridgeText(page, 'Flood water rising on our street')
    const fallback = page.locator('.fallback-list a')
    await expect(fallback.first()).toBeVisible()
    for (const link of await fallback.all()) {
      await expect(link).toHaveAccessibleName(/(OpenStreetMap|Google Maps).+\S/)
    }
  })

  test('rows 11–12: the language toggle reports pressed and lang; dictation announces listening', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      class QuietMicrophone {
        lang = ''
        continuous = false
        interimResults = false
        onresult?: unknown
        onend?: () => void
        onerror?: unknown
        start() {
          return undefined
        }
        stop() {
          this.onend?.()
        }
      }
      // Chrome has the standard name too, and the app prefers it, so both are replaced.
      for (const name of ['SpeechRecognition', 'webkitSpeechRecognition']) {
        Object.defineProperty(window, name, { value: QuietMicrophone, configurable: true })
      }
    })
    await page.goto('/')
    await page.getByRole('button', { name: 'Dictate' }).click()
    const listening = page.getByText('Listening…')
    await expect(listening).toHaveAttribute('aria-live', 'polite')
    await page.getByRole('button', { name: 'Stop dictation' }).click()
    await expect(listening).toHaveCount(0)

    const hindi = page.getByRole('button', { name: 'हिन्दी' })
    await hindi.click()
    await expect(hindi).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
  })

  test('row 13: offline numbers are phone links with spoken names', async ({ page, context }) => {
    await page.goto('/')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await page.evaluate(() => navigator.serviceWorker.ready)
    await context.setOffline(true)
    await page.reload()
    const card = page.getByRole('region', { name: 'You are offline' })
    const phoneLinks = card.getByRole('link')
    expect(await phoneLinks.count()).toBeGreaterThanOrEqual(4)
    for (const link of await phoneLinks.all()) {
      await expect(link).toHaveAttribute('href', /^tel:\d+$/)
      await expect(link).toHaveAccessibleName(/^\d+ · \S/)
    }
    await context.setOffline(false)
  })
})
