#!/usr/bin/env node
// Production smoke test: boots the built app (next start) with a local fake of every external API and checks
// the home page, /api/health, /api/bridge, /api/nearby and /api/packet/verify. Usage: npm run build && npm run smoke:prod
import { spawn } from 'node:child_process'

const APP_PORT = 3300
const FAKE_PORT = 4310
const base = `http://127.0.0.1:${APP_PORT}`
const children = []

function start(command, args, env = {}) {
  const child = spawn(command, args, { env: { ...process.env, ...env }, stdio: 'ignore' })
  children.push(child)
}

async function waitForServer(url) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`server did not start: ${url}`)
}

const postJson = (path, body) =>
  fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

const checks = [
  [
    'GET /',
    async () => {
      const response = await fetch(`${base}/`)
      const html = await response.text()
      return (
        response.ok &&
        html.includes('LifeLine') &&
        Boolean(response.headers.get('content-security-policy'))
      )
    },
  ],
  [
    'GET /api/health',
    async () => (await (await fetch(`${base}/api/health`)).json()).status === 'ok',
  ],
  [
    'POST /api/bridge (emergency)',
    async () =>
      (await (await postJson('/api/bridge', { text: 'My father has chest pain' })).json())
        .status === 'emergency',
  ],
  [
    'POST /api/bridge (Gemini via fake)',
    async () =>
      (await (await postJson('/api/bridge', { text: 'Taking Warf 5 mg and Ecosprin 75' })).json())
        .aiMode === 'gemini',
  ],
  [
    'POST /api/nearby',
    async () =>
      (await (await postJson('/api/nearby', { latitude: 28.61, longitude: 77.21 })).json()).places
        .length > 0,
  ],
  [
    'POST /api/packet/verify',
    async () => {
      const plan = await (
        await postJson('/api/bridge', { text: 'Grandfather unconscious, takes Warf 5 mg' })
      ).json()
      const genuine = await (
        await postJson('/api/packet/verify', { packet: plan.handoffs.clinicianPacket })
      ).json()
      const tampered = await (
        await postJson('/api/packet/verify', { packet: `${plan.handoffs.clinicianPacket}x` })
      ).json()
      return genuine.isValid === true && tampered.isValid === false
    },
  ],
]

let failures = 0
try {
  start('node', ['tests/e2e/support/fakeExternalApis.mjs', String(FAKE_PORT)])
  start('npx', ['next', 'start', '--port', String(APP_PORT)], {
    GEMINI_API_KEY: 'smoke-test-key',
    GEMINI_MODEL: 'e2e-primary,e2e-backup',
    PACKET_SIGNING_SECRET: 'smoke-signing-secret-that-is-long-enough',
    EXTERNAL_API_BASE_URL_OVERRIDE: `http://127.0.0.1:${FAKE_PORT}`,
  })
  await waitForServer(`http://127.0.0.1:${FAKE_PORT}/health`)
  await waitForServer(`${base}/api/health`)
  for (const [name, check] of checks) {
    const passed = await check().catch(() => false)
    if (!passed) failures += 1
    console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}`)
  }
} finally {
  for (const child of children) child.kill()
}
console.log(failures === 0 ? 'Smoke: all checks passed' : `Smoke: ${failures} failed`)
process.exit(failures === 0 ? 0 : 1)
