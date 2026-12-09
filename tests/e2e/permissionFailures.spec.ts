// When the browser blocks location or the microphone, the page says why and what to try, and stays usable.
import { expect, expectNoAxeViolations, test } from './support/appTest'

test('a blocked location is explained in the page and the person can still go on', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Use my location' }).click()
  const note = page.getByText(/Location not available: it is blocked for this site/)
  await expect(note).toBeVisible()
  await expect(note).toContainText('allow Location')
  await expect(page.getByRole('button', { name: 'Use my location' })).toBeEnabled()
  await expectNoAxeViolations(page)
})

test.describe('dictation that stops with an error', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      class DeniedMicrophone {
        lang = ''
        continuous = false
        interimResults = false
        onresult?: unknown
        onend?: () => void
        onerror?: (event: { error: string }) => void
        start() {
          setTimeout(() => this.onerror?.({ error: 'not-allowed' }), 0)
        }
        stop() {
          this.onend?.()
        }
      }
      // Chrome has the standard name too, and the app prefers it, so both are replaced.
      for (const name of ['SpeechRecognition', 'webkitSpeechRecognition']) {
        Object.defineProperty(window, name, { value: DeniedMicrophone, configurable: true })
      }
    })
  })

  test('says the microphone is blocked, announces it, and lets the person try again', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Dictate' }).click()
    const alert = page.getByRole('alert').filter({ hasText: 'Dictation is blocked' })
    await expect(alert).toBeVisible()
    await expect(alert).toContainText('allow the microphone')
    await expect(page.getByRole('button', { name: 'Dictate' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    await expectNoAxeViolations(page)
  })
})
