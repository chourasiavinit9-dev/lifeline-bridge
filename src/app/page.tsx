// Home page: server entry rendered per request so the CSP nonce applies.
import { connection } from 'next/server'

export default async function HomePage() {
  await connection()
  return (
    <main id="main-content" tabIndex={-1}>
      <h1>LifeLine Bridge</h1>
      <p>If anyone is in danger, call 112.</p>
    </main>
  )
}
