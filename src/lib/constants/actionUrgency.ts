// How urgently a proposed action is ranked: lower sorts first in the plan.
export const ACTION_URGENCY = {
  /** Calls triggered by an emergency rule. */
  emergency: 0,
  /** Steps backed by warning evidence (interaction, heavy rain, poor air, debunked claim). */
  warning: 1,
  /** General curated guidance. */
  guidance: 2,
} as const
