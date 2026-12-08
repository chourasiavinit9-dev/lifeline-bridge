// WCAG 2.2.2 in a real browser: after "Pause animations" nothing loops, in any state, and the choice survives reload.
import type { Page } from '@playwright/test'
import { bridgeExample, expect, expectNoAxeViolations, test } from './support/appTest'

const countLoopingAnimations = (page: Page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((animation) => animation.playState === 'running')
        .filter((animation) => animation.effect?.getTiming().iterations === Infinity).length,
  )

const pauseButton = (page: Page) => page.getByRole('button', { name: 'Pause animations' })

test.use({ reducedMotion: 'no-preference' })

test('stops every looping animation, with a plan on screen and after a reload', async ({
  page,
}) => {
  await page.goto('/')
  await expect.poll(() => countLoopingAnimations(page)).toBeGreaterThan(0)
  await expect(async () => {
    if ((await pauseButton(page).getAttribute('aria-pressed')) !== 'true') {
      await pauseButton(page).click()
    }
    await expect(pauseButton(page)).toHaveAttribute('aria-pressed', 'true', { timeout: 1000 })
  }).toPass()
  await expect.poll(() => countLoopingAnimations(page)).toBe(0)
  await bridgeExample(page, 'Medicine list')
  expect(await countLoopingAnimations(page)).toBe(0)
  await expectNoAxeViolations(page)
  await page.reload()
  await expect(pauseButton(page)).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => countLoopingAnimations(page)).toBe(0)
})

test('is a target of at least 44 × 44 px on a 320 px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/')
  const box = await pauseButton(page).boundingBox()
  expect(box?.width).toBeGreaterThanOrEqual(43.5)
  expect(box?.height).toBeGreaterThanOrEqual(43.5)
})
