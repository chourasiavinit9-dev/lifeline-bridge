// Signs and verifies the tamper-evident clinician QR packet (HMAC-SHA256 over a compact JSON summary).
import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import type { BridgePlan } from '@/lib/types/bridgeTypes'

const PACKET_VERSION = 1
const MIN_SECRET_LENGTH = 16
const MAX_PACKET_ITEMS = 8

const packetPayloadSchema = z.object({
  v: z.literal(PACKET_VERSION),
  issuedAt: z.iso.datetime(),
  status: z.string(),
  medicines: z.array(z.string()),
  conditions: z.array(z.string()),
  symptoms: z.array(z.string()),
  emergencies: z.array(z.string()),
  warnings: z.array(z.string()),
})

export type ClinicianPacketPayload = z.infer<typeof packetPayloadSchema>

function readSecret(): string | null {
  const secret = process.env.PACKET_SIGNING_SECRET ?? ''
  return secret.length >= MIN_SECRET_LENGTH ? secret : null
}

function sign(encodedPayload: string, secret: string): string {
  return createHmac('sha256', secret).update(encodedPayload).digest('base64url')
}

/** Keeps the payload small enough for a QR code: names only, capped lists. */
export function buildPacketPayload(plan: BridgePlan, issuedAt: string): ClinicianPacketPayload {
  const warnings = plan.evidence
    .filter((evidenceItem) => evidenceItem.status === 'warning')
    .map((evidenceItem) => evidenceItem.summary)
  const cap = (items: string[]) => items.slice(0, MAX_PACKET_ITEMS)
  return {
    v: PACKET_VERSION,
    issuedAt,
    status: plan.status,
    medicines: cap(plan.facts.medicines),
    conditions: cap(plan.facts.conditions),
    symptoms: cap(plan.facts.symptoms),
    emergencies: cap(plan.emergencies.map((match) => match.title)),
    warnings: cap(warnings),
  }
}

/** Returns "<base64url payload>.<base64url signature>", or undefined when no signing secret is configured. */
export function signClinicianPacket(payload: ClinicianPacketPayload): string | undefined {
  const secret = readSecret()
  if (!secret) return undefined
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `${encodedPayload}.${sign(encodedPayload, secret)}`
}

export type PacketVerification =
  { isValid: true; payload: ClinicianPacketPayload } | { isValid: false }

function decodePayload(encodedPayload: string): ClinicianPacketPayload | null {
  try {
    const parsed = packetPayloadSchema.safeParse(
      JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')),
    )
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/** Constant-time signature check; any edit to the payload or signature makes the packet invalid. */
export function verifyClinicianPacket(packet: string): PacketVerification {
  const secret = readSecret()
  const [encodedPayload = '', signature = ''] = packet.split('.')
  if (!secret || !encodedPayload || !signature) return { isValid: false }
  const expected = Buffer.from(sign(encodedPayload, secret))
  const received = Buffer.from(signature)
  if (expected.length !== received.length || !timingSafeEqual(expected, received))
    return { isValid: false }
  const payload = decodePayload(encodedPayload)
  return payload ? { isValid: true, payload } : { isValid: false }
}
