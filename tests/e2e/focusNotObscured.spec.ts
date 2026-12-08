// WCAG 2.4.11: on phones the fixed bottom bar must never cover the element that has keyboard focus.
import type { Page } from '@playwright/test'
import { bridgeExample, expect, test } from './support/appTest'

const MAX_TAB_STOPS = 90
/** Proof that tabbing really walked the plan, so an immovable focus cannot pass. */
const MIN_STOPS_INSIDE_PLAN = 20
/** Chrome animates the scroll that follows focus, so each stop is judged once it has settled. */
const SCROLL_SETTLE_MS = 1000

/** The focused element's text when it still reaches behind the fixed bar, otherwise an empty string. */
const readCoveredFocus = (page: Page) =>
  page.evaluate(() => {
    const element = document.activeElement
    const bar = document.querySelector('.action-bar')
    if (!bar) return 'the fixed bar is missing'
    if (!element || element === document.body || bar.contains(element)) return ''
    const isCovered = element.getBoundingClientRect().bottom > bar.getBoundingClientRect().top
    return isCovered ? (element.textContent ?? element.tagName) : ''
  })

for (const width of [320, 390]) {
  test(`keyboard focus stays above the fixed bar at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 })
    await page.goto('/')
    await bridgeExample(page, 'Road accident')
    await expect(page.locator('.action-bar')).toBeVisible()
    // Late nearby results and map tiles would move content under the focus being measured.
    await expect(page.getByText('Searching OpenStreetMap…')).toHaveCount(0)
    await expect(page.locator('.leaflet-control-zoom').first()).toBeAttached()
    await page.waitForLoadState('networkidle')
    await page.locator('body').focus()
    let stopsInsidePlan = 0
    for (let step = 0; step < MAX_TAB_STOPS; step += 1) {
      await page.keyboard.press('Tab')
      if (await page.locator('.results :focus').count()) stopsInsidePlan += 1
      await expect
        .poll(() => readCoveredFocus(page), { timeout: SCROLL_SETTLE_MS, intervals: [0, 20, 50] })
        .toBe('')
    }
    expect(stopsInsidePlan).toBeGreaterThan(MIN_STOPS_INSIDE_PLAN)
  })
}
