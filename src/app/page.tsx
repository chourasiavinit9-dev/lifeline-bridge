// Home page: server entry rendered per request (so the CSP nonce applies) that mounts the client app.
import { connection } from 'next/server'
import { LifeLineApp } from '@/components/LifeLineApp'

export default async function HomePage() {
  await connection()
  return <LifeLineApp />
}
