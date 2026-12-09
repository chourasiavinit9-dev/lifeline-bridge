// Turns TomTom incident results into evidence for a traffic report; anything not confirmed stays flagged.
import { ACTION_URGENCY } from '@/lib/constants/actionUrgency'
import { pickText } from '@/lib/i18n/localizedText'
import type {
  EvidenceStatus,
  Language,
  LocalizedText,
  ProposedAction,
  VerificationOutcome,
} from '@/lib/types/bridgeTypes'

const TRAFFIC_SOURCE = 'TomTom Traffic Incidents'
const TRAFFIC_SOURCE_URL = 'https://developer.tomtom.com/'
const EVIDENCE_ID = 'traffic-incidents'
const MAX_ROAD_NAME_CHARACTERS = 60

export interface TrafficIncident {
  /** TomTom iconCategory number. */
  category: number
  delayMagnitude: number
  from?: string
  to?: string
}

export type TrafficUncheckedReason = 'notConfigured' | 'needsLocation' | 'failed'

/** TomTom iconCategory values this app asks for. */
const CATEGORY_LABELS: Record<number, LocalizedText> = {
  1: { en: 'accident', hi: 'दुर्घटना' },
  6: { en: 'traffic jam', hi: 'ट्रैफ़िक जाम' },
  7: { en: 'lane closed', hi: 'लेन बंद' },
  8: { en: 'road closed', hi: 'सड़क बंद' },
  9: { en: 'road works', hi: 'सड़क निर्माण' },
  11: { en: 'flooding', hi: 'जलभराव' },
  14: { en: 'broken-down vehicle', hi: 'खराब वाहन' },
}
const OTHER_LABEL: LocalizedText = { en: 'incident', hi: 'घटना' }

export const TRAFFIC_CATEGORY_FILTER = Object.keys(CATEGORY_LABELS).join(',')

const TRAFFIC_TEXT = {
  found: {
    en: 'TomTom lists {count} current incident(s) within about {radius} km, for example: {category}{where}.',
    hi: 'TomTom के अनुसार लगभग {radius} किमी में {count} मौजूदा घटनाएं हैं, जैसे: {category}{where}।',
  },
  none: {
    en: 'TomTom lists no current incident within about {radius} km. That does not rule out your report, so it stays unverified.',
    hi: 'TomTom में लगभग {radius} किमी तक कोई मौजूदा घटना नहीं है। इससे आपकी सूचना गलत साबित नहीं होती, इसलिए यह अपुष्ट है।',
  },
  notConfigured: {
    en: 'Traffic report unverified (no traffic source configured on this server).',
    hi: 'ट्रैफ़िक सूचना अपुष्ट (इस सर्वर पर कोई ट्रैफ़िक स्रोत कॉन्फ़िगर नहीं है)।',
  },
  needsLocation: {
    en: 'Traffic report unverified: share your location to check it against TomTom.',
    hi: 'ट्रैफ़िक सूचना अपुष्ट: TomTom से जांचने के लिए अपनी लोकेशन साझा करें।',
  },
  failed: {
    en: 'Traffic report unverified: the TomTom traffic service could not be reached.',
    hi: 'ट्रैफ़िक सूचना अपुष्ट: TomTom ट्रैफ़िक सेवा से संपर्क नहीं हो सका।',
  },
  foundAction: {
    en: 'Avoid the stretch TomTom reports and choose another route before you set off.',
    hi: 'TomTom में बताए हिस्से से बचें और निकलने से पहले दूसरा रास्ता चुनें।',
  },
}

function toOutcome(
  status: EvidenceStatus,
  summary: string,
  actions: ProposedAction[],
): VerificationOutcome {
  const source = TRAFFIC_SOURCE
  const sourceUrl = TRAFFIC_SOURCE_URL
  return {
    evidence: [{ id: EVIDENCE_ID, kind: 'traffic', status, source, sourceUrl, summary }],
    actions,
    ledger: [{ stage: 'verification', label: summary, outcome: 'warning', source }],
  }
}

function describeStretch({ from, to }: TrafficIncident): string {
  const names = [from, to].flatMap((name) => name?.slice(0, MAX_ROAD_NAME_CHARACTERS) || [])
  return names.length > 0 ? ` (${names.join(' → ')})` : ''
}

/** The incident with the largest delay is named; with none listed the report stays unverified. */
export function assessTraffic(
  incidents: TrafficIncident[],
  radiusKm: number,
  language: Language,
): VerificationOutcome {
  const worst = [...incidents].sort((left, right) => right.delayMagnitude - left.delayMagnitude)[0]
  if (!worst) {
    const summary = pickText(TRAFFIC_TEXT.none, language, { radius: radiusKm })
    return toOutcome('unverified', summary, [])
  }
  const summary = pickText(TRAFFIC_TEXT.found, language, {
    count: incidents.length,
    radius: radiusKm,
    category: pickText(CATEGORY_LABELS[worst.category] ?? OTHER_LABEL, language),
    where: describeStretch(worst),
  })
  const action = {
    id: `${EVIDENCE_ID}-action`,
    kind: 'avoid' as const,
    text: pickText(TRAFFIC_TEXT.foundAction, language),
    evidenceIds: [EVIDENCE_ID],
    urgency: ACTION_URGENCY.warning,
  }
  return toOutcome('warning', summary, [action])
}

/** Says why the report was not checked: no key, no location, or the service failed. */
export function assessTrafficUnchecked(
  reason: TrafficUncheckedReason,
  language: Language,
): VerificationOutcome {
  const status = reason === 'failed' ? 'unavailable' : 'unverified'
  return toOutcome(status, pickText(TRAFFIC_TEXT[reason], language), [])
}
