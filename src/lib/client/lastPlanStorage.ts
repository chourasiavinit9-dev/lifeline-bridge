// Keeps the last plan only in this browser (localStorage) for the offline emergency card; never sent anywhere.
import type { BridgePlan } from '@/lib/types/bridgeTypes'

const LAST_PLAN_KEY = 'lifeline:lastPlan'

function readStoredText(): string | null {
  try {
    return window.localStorage.getItem(LAST_PLAN_KEY)
  } catch {
    return null
  }
}

/** Returns the stored plan if present and still valid; the schema chunk is cached by the service worker. */
export async function loadLastPlan(): Promise<BridgePlan | null> {
  const stored = readStoredText()
  if (!stored) return null
  const { bridgePlanSchema } = await import('@/lib/schemas/planSchemas')
  try {
    const parsed = bridgePlanSchema.safeParse(JSON.parse(stored))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/** Saves the plan without its handoff drafts or source text, keeping only what the offline card shows. */
export function saveLastPlan(plan: BridgePlan): void {
  try {
    const compact: BridgePlan = { ...plan, handoffs: {}, sourceText: '' }
    window.localStorage.setItem(LAST_PLAN_KEY, JSON.stringify(compact))
  } catch {
    // Storage can be full or blocked (private mode); the offline card then shows numbers only.
  }
}
