// Keyboard order, focus restore, announcements, target size, zoom and reduced motion in a real browser.
import type { Page } from '@playwright/test'
import { bridgeExample, expect, expectNoAxeViolations, test } from './support/appTest'

const VIEWPORTS = {
  phone: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 },
  desktop: { width: 1280, height: 800 },
}

/** A stand-in recogniser so the real Dictate button and listening state can be tested without a microphone. */
async function installFakeSpeechRecognition(page: Page) {
  await page.addInitScript(() => {
    class FakeRecognition {
      lang = ''
      continuous = false
      interimResults = false
      onresult: unknown = null
      onend: (() => void) | null = null
      onerror: unknown = null
      start() {}
      stop() {
        this.onend?.()
      }
    }
    /* newer Chrome ships an unprefixed SpeechRecognition that the app prefers, so replace both */
    for (const name of ['SpeechRecognition', 'webkitSpeechRecognition']) {
      Object.defineProperty(window, name, { value: FakeRecognition, configurable: true })
    }
  })
}

/** Clicks Dictate until listening starts: a click that lands before hydration finishes would otherwise be lost. */
async function startDictation(page: Page) {
  const stopButton = page.getByRole('button', { name: 'Stop dictation' })
  await expect(async () => {
    if (!(await stopButton.isVisible())) await page.getByRole('button', { name: 'Dictate' }).click()
    await expect(stopButton).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 10_000 })
}

async function readFocusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const element = document.activeElement
    if (!element) return ''
    const label = element.id
      ? document.querySelector(`label[for="${element.id}"]`)?.textContent
      : null
    return (element.getAttribute('aria-label') ?? label ?? element.textContent ?? '').trim()
  })
}

test.describe('focus and announcements', () => {
  test.use({ viewport: VIEWPORTS.desktop })

  test('keyboard focus order follows the visual order', async ({ page }) => {
    await installFakeSpeechRecognition(page)
    await page.goto('/')
    const names: string[] = []
    for (let step = 0; step < 15; step += 1) {
      await page.keyboard.press('Tab')
      names.push(await readFocusedName(page))
    }
    expect(names).toEqual([
      'Skip to content / मुख्य सामग्री पर जाएं',
      'LifeLine Bridge',
      'Bridge',
      'Examples',
      'How it works',
      'Safety',
      'EN',
      'हिन्दी',
      'Pause animations',
      'Situation, symptoms, medicine list or forwarded message',
      'Dictate',
      'Add photo',
      'Add voice note',
      'Use my location',
      'Bridge it',
    ])
    await expect(
      page.getByLabel('Situation, symptoms, medicine list or forwarded message'),
    ).toHaveCount(1)
  })

  test('focus returns to the photo picker when an attachment is removed', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Prescription photo' }).click()
    await page.getByRole('button', { name: 'Remove Photo attached' }).click()
    await expect(page.getByLabel('Add photo')).toBeFocused()
  })

  test('loading and the finished plan are announced in the polite status region', async ({
    page,
  }) => {
    await page.route('**/api/bridge', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600))
      await route.continue()
    })
    await page.goto('/')
    await page.getByRole('button', { name: 'Medicine list' }).click()
    await page.getByRole('button', { name: 'Bridge it' }).click()
    const liveRegion = page.locator('.results__status')
    await expect(liveRegion).toHaveAttribute('aria-live', 'polite')
    await expect(liveRegion).toContainText('Reading and verifying…')
    await expect(liveRegion).toContainText(/Verified plan|Emergency|AI unavailable/)
    await expect(page.locator('#plan-heading')).toBeFocused()
  })

  test('listening state is announced and the Dictate pill shows it', async ({ page }) => {
    await installFakeSpeechRecognition(page)
    await page.goto('/')
    await startDictation(page)
    await expect(page.getByRole('button', { name: 'Stop dictation' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.locator('.field-note[aria-live="polite"]')).toHaveText('Listening…')
  })
})

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  test(`axe has no violations in the listening state on ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await installFakeSpeechRecognition(page)
    await page.goto('/')
    await startDictation(page)
    await expectNoAxeViolations(page)
  })
}

test.describe('sizing, zoom and motion', () => {
  for (const [name, viewport] of [
    ['phone', VIEWPORTS.phone],
    ['desktop', VIEWPORTS.desktop],
  ] as const) {
    test(`every visible target is at least 44 × 44 px on ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('/')
      await bridgeExample(page, 'Flooding')
      await expect(page.locator('.leaflet-control-zoom-in')).toBeVisible()
      const undersized = await page.evaluate(() =>
        [...document.querySelectorAll('a, button, label.file-picker, textarea')]
          .filter(
            (element) =>
              !element.closest('.leaflet-control-attribution') &&
              !element.classList.contains('skip-link'),
          )
          .map((element) => ({ element, box: element.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0 && box.height > 0)
          /* half a pixel of tolerance for sub-pixel layout (44 px often measures 43.99) */
          .filter(({ box }) => box.width < 43.5 || box.height < 43.5)
          .map(
            ({ element, box }) =>
              `${element.textContent?.trim().slice(0, 30)} ${Math.round(box.width)}x${Math.round(box.height)}`,
          ),
      )
      expect(undersized).toEqual([])
    })
  }

  for (const [zoom, width, height] of [
    ['200%', 640, 400],
    ['400%', 320, 200],
  ] as const) {
    test(`content reflows without horizontal scrolling at ${zoom} zoom`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await bridgeExample(page, 'Medicine list')
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
      await expect(page.locator('#plan-heading')).toBeVisible()
    })
  }

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('no animation runs, on the home page or with a plan', async ({ page }) => {
      await page.goto('/')
      await bridgeExample(page, 'Voice (Hindi)')
      const running = await page.evaluate(
        () =>
          document.getAnimations().filter((animation) => animation.playState === 'running').length,
      )
      expect(running).toBe(0)
    })
  })
})
