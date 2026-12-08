// Small decorative SVG icons; status is always shown with text too, so these are aria-hidden.
import type { PlanStatus } from '@/lib/types/bridgeTypes'

const ICON_PATHS: Record<PlanStatus | 'pass' | 'warning', string> = {
  emergency: 'M12 3 2 21h20L12 3Zm0 6v5m0 3v.5',
  act: 'M4 12.5 9.5 18 20 6',
  review: 'M12 8v5m0 3v.5M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
  degraded: 'M3 3l18 18M8.5 8.5A5 5 0 0 0 12 17a5 5 0 0 0 3.5-1.5M12 3v2m9 7h-2',
  pass: 'M5 12.5 10 17 19 7',
  warning: 'M12 7v6m0 3v.5',
}

/** A 24 px stroke icon for a plan status or a timeline outcome. */
export function StatusIcon({ name }: Readonly<{ name: keyof typeof ICON_PATHS }>) {
  return (
    <svg
      className="status-icon"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={ICON_PATHS[name]}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** The original eight-point starburst used in the hero; purely decorative. */
export function Starburst() {
  return (
    <svg className="starburst" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <path d="M60 4l10 30 30-12-12 30 30 10-30 10 12 30-30-12-10 30-10-30-30 12 12-30L2 62l30-10-12-30 30 12z" />
    </svg>
  )
}
