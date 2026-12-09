// Windows High Contrast, emulated in Chrome: status stays in words, edges and focus stay visible, text keeps contrast.
import type { Page } from '@playwright/test'
import { bridgeText, expect, test } from './support/appTest'

/**
 * axe reads the authored colours, not the forced ones, so contrast is measured here from the computed
 * colours: each visible text element against the nearest painted background behind it.
 */
function measureTextContrast(page: Page): Promise<{ lowest: number; checked: number }> {
  return page.evaluate(() => {
    const channels = (colour: string) => (colour.match(/[\d.]+/g) ?? []).map(Number)
    const luminance = (colour: string) => {
      const [red = 0, green = 0, blue = 0] = channels(colour).map((value) => {
        const share = value / 255
        return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue
    }
    const paintedBackground = (element: Element | null): string => {
      if (!element) return 'rgb(255, 255, 255)'
      const background = getComputedStyle(element).backgroundColor
      return channels(background)[3] === 0 ? paintedBackground(element.parentElement) : background
    }
    const ratios = [...document.querySelectorAll('h1, h2, p, a, button, label, li')]
      .filter((element) => element.textContent?.trim() && element.getClientRects().length > 0)
      .map((element) => {
        const [lighter, darker] = [getComputedStyle(element).color, paintedBackground(element)]
          .map(luminance)
          .sort((first, second) => second - first)
        return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05)
      })
    return { lowest: Math.min(...ratios), checked: ratios.length }
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`in ${colorScheme} forced colours the plan keeps status words, edges, focus and contrast`, async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: 'active', colorScheme })
    await page.goto('/')
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true)
    await bridgeText(page, 'My father has chest pain and is sweating a lot')

    const status = page.locator('.card--status')
    await expect(status).toContainText('Emergency')
    expect(await status.evaluate((card) => getComputedStyle(card).borderTopStyle)).toBe('solid')
    const listen = page.getByRole('button', { name: 'Listen' })
    const pillBorder = await listen.evaluate((pill) => getComputedStyle(pill).borderTopWidth)
    expect(Number.parseFloat(pillBorder)).toBeGreaterThanOrEqual(2)

    await listen.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    expect(await listen.evaluate((pill) => getComputedStyle(pill).outlineStyle)).not.toBe('none')
    const contrast = await measureTextContrast(page)
    expect(contrast.checked).toBeGreaterThan(20)
    expect(contrast.lowest).toBeGreaterThanOrEqual(4.5)
  })
}
