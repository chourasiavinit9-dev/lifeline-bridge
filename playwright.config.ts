// Playwright config: boots a fake external-API server plus the production build, never real Gemini or public APIs.
import { defineConfig } from '@playwright/test'

const APP_PORT = 3100
const FAKE_API_PORT = 4010
const fakeApiBaseUrl = `http://127.0.0.1:${FAKE_API_PORT}`
const channel = process.env.PW_CHANNEL

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${APP_PORT}`,
    trace: 'retain-on-failure',
    ...(channel ? { channel } : {}),
  },
  webServer: [
    {
      command: `node tests/e2e/support/fakeExternalApis.mjs ${FAKE_API_PORT}`,
      url: `${fakeApiBaseUrl}/health`,
      reuseExistingServer: false,
    },
    {
      command: `npx next start --port ${APP_PORT}`,
      url: `http://127.0.0.1:${APP_PORT}/api/health`,
      reuseExistingServer: false,
      env: {
        GEMINI_API_KEY: 'e2e-test-key',
        GEMINI_MODEL: 'e2e-primary,e2e-backup',
        FACT_CHECK_API_KEY: 'e2e-fact-key',
        TOMTOM_API_KEY: 'e2e-tomtom-key',
        PACKET_SIGNING_SECRET: 'e2e-signing-secret-that-is-long-enough',
        EXTERNAL_API_BASE_URL_OVERRIDE: fakeApiBaseUrl,
      },
    },
  ],
})
