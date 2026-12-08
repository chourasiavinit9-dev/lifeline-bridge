// Shared Playwright fixture: blocks map tiles (no real OpenStreetMap traffic in tests) and offers helpers.
import { randomInt } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'
import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test'

const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
)

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const OCTET_MAX = 254

/**
 * Each test gets its own client address so per-client rate limits (10 bridge calls a minute) apply per test,
 * exactly as they would for separate people. In production Vercel overwrites this header.
 */
function buildClientHeaders(): Record<string, string> {
  return {
    'x-forwarded-for': `10.${randomInt(1, OCTET_MAX)}.${randomInt(1, OCTET_MAX)}.${randomInt(1, OCTET_MAX)}`,
  }
}

export const test = base.extend<{ request: APIRequestContext }>({
  request: async ({ playwright, baseURL }, provide) => {
    const context = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: buildClientHeaders(),
    })
    await provide(context)
    await context.dispose()
  },
  page: async ({ page }, provide) => {
    await page.setExtraHTTPHeaders(buildClientHeaders())
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: TRANSPARENT_PNG }),
    )
    await provide(page)
  },
})

export { expect }

/** Fills the workbench via an example pill and submits with the visible "Bridge it" button. */
export async function bridgeExample(page: Page, exampleName: string): Promise<void> {
  await page.getByRole('button', { name: exampleName, exact: true }).click()
  await page.getByRole('button', { name: 'Bridge it' }).click()
  await expect(page.locator('#plan-heading')).toBeVisible()
}

/** Types free text into the workbench and submits it. */
export async function bridgeText(page: Page, text: string): Promise<void> {
  await page.getByLabel('Situation, symptoms, medicine list or forwarded message').fill(text)
  await page.getByRole('button', { name: 'Bridge it' }).click()
  await expect(page.locator('#plan-heading')).toBeVisible()
}

export async function expectNoAxeViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  expect(violations).toEqual([])
}
