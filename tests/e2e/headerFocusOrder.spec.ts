// WCAG 2.4.3: tabbing through the header follows what is on screen, row by row and left to right, at every width.
import type { Page } from '@playwright/test'
import { expect, test } from './support/appTest'

const HEADER_STOPS = [
  'LifeLine Bridge',
  'Bridge',
  'Examples',
  'How it works',
  'Safety',
  'EN',
  'हिन्दी',
  'Pause animations',
]

const readFocused = (page: Page) =>
  page.evaluate(() => {
    const element = document.activeElement
    const box = element?.getBoundingClientRect()
    return {
      name: element?.textContent?.trim() ?? '',
      centreY: box ? box.top + box.height / 2 : 0,
      left: box?.left ?? 0,
      height: box?.height ?? 0,
    }
  })

for (const width of [320, 390, 820, 1280]) {
  test(`header focus order matches the visual order at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    await page.keyboard.press('Tab')
    const stops = []
    for (let step = 0; step < HEADER_STOPS.length; step += 1) {
      await page.keyboard.press('Tab')
      stops.push(await readFocused(page))
    }
    expect(stops.map((stop) => stop.name)).toEqual(HEADER_STOPS)
    for (const [index, stop] of stops.entries()) {
      const previous = stops[index - 1]
      if (!previous) continue
      const isSameRow = Math.abs(stop.centreY - previous.centreY) < previous.height / 2
      if (isSameRow)
        expect(stop.left, `${stop.name} follows to the right`).toBeGreaterThan(previous.left)
      else expect(stop.centreY, `${stop.name} follows below`).toBeGreaterThan(previous.centreY)
    }
  })
}
