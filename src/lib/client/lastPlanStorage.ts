// Keeps the last plan only in this browser (localStorage) for the offline emergency card; never sent anywhere.
import { bridgePlanSchema } from '@/lib/schemas/planSchemas'
import type { BridgePlan } from '@/lib/types/bridgeTypes'

const LAST_PLAN_KEY = 'lifeline:lastPlan'

/** Returns the stored plan if it is present and still valid; storage errors read as "no plan". */
export function loadLastPlan(): BridgePlan | null {
  try {
    const stored = window.localStorage.getItem(LAST_PLAN_KEY)
    if (!stored) return null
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
