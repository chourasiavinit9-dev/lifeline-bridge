// Keyboard users keep their place: a button that goes busy must not drop focus to the top of the page.
import { expect, test } from './support/appTest'

const REPLY_DELAY_MS = 600

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`focus stays on "Bridge it" when the request fails at ${viewport.width} px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.route('**/api/bridge', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, REPLY_DELAY_MS))
      await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' })
    })
    await page.goto('/')
    await page
      .getByLabel('Situation, symptoms, medicine list or forwarded message')
      .fill('chest pain')
    const bridgeButton = page.getByRole('button', { name: 'Bridge it' })
    await bridgeButton.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('alert').filter({ hasText: '112' })).toBeVisible()
    await expect(bridgeButton).toBeFocused()
  })
}

test('a second press while busy sends nothing more', async ({ page }) => {
  let requests = 0
  await page.route('**/api/bridge', async (route) => {
    requests += 1
    await new Promise((resolve) => setTimeout(resolve, REPLY_DELAY_MS))
    await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' })
  })
  await page.goto('/')
  await page
    .getByLabel('Situation, symptoms, medicine list or forwarded message')
    .fill('chest pain')
  await page.getByRole('button', { name: 'Bridge it' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Bridging…' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert').filter({ hasText: '112' })).toBeVisible()
  expect(requests).toBe(1)
})
