// Turns live hazard readings (rain, heat, AQI, earthquakes) into evidence, actions and ledger entries.
import { ACTION_URGENCY } from '@/lib/constants/actionUrgency'
import {
  classifyHeat,
  classifyRainfall,
  computeCpcbAqi,
  isUnhealthyAqi,
} from '@/lib/domain/civic/hazardThresholds'
import { HAZARD_CATEGORY_LABELS, HAZARD_TEXT } from '@/lib/domain/civic/hazardText'
import { pickText } from '@/lib/i18n/localizedText'
import type {
  EvidenceStatus,
  Language,
  LocalizedText,
  ProposedAction,
  VerificationOutcome,
} from '@/lib/types/bridgeTypes'

const HAZARD_SOURCES = {
  weather: { name: 'Open-Meteo forecast (IMD thresholds)', url: 'https://open-meteo.com/' },
  airQuality: { name: 'Open-Meteo air quality (CPCB AQI)', url: 'https://open-meteo.com/' },
  earthquake: { name: 'USGS earthquake feed', url: 'https://earthquake.usgs.gov/' },
} as const

export type HazardKind = keyof typeof HAZARD_SOURCES

interface HazardFinding {
  kind: HazardKind
  id: string
  status: EvidenceStatus
  summary: string
  warningAction?: LocalizedText
}

function buildWarningActions(finding: HazardFinding, language: Language): ProposedAction[] {
  if (finding.status !== 'warning' || !finding.warningAction) return []
  const text = pickText(finding.warningAction, language)
  const action = {
    id: `${finding.id}-action`,
    kind: 'avoid' as const,
    text,
    urgency: ACTION_URGENCY.warning,
  }
  return [{ ...action, evidenceIds: [finding.id] }]
}

function toOutcome(finding: HazardFinding, language: Language): VerificationOutcome {
  const { name: source, url: sourceUrl } = HAZARD_SOURCES[finding.kind]
  const { id, kind, status, summary } = finding
  const isClear = status === 'clear' || status === 'confirmed'
  return {
    evidence: [{ id, kind, status, source, sourceUrl, summary }],
    actions: buildWarningActions(finding, language),
    ledger: [
      { stage: 'verification', label: summary, outcome: isClear ? 'pass' : 'warning', source },
    ],
  }
}

export function assessRainfall(dailyRainMm: number, language: Language): VerificationOutcome {
  const category = classifyRainfall(dailyRainMm)
  const values = {
    mm: dailyRainMm.toFixed(1),
    category: pickText(HAZARD_CATEGORY_LABELS[category], language),
  }
  const summary = pickText(HAZARD_TEXT.rain, language, values)
  const status: EvidenceStatus = category === 'belowHeavy' ? 'clear' : 'warning'
  const finding = { kind: 'weather' as const, id: 'weather-rain', status, summary }
  return toOutcome({ ...finding, warningAction: HAZARD_TEXT.rainAction }, language)
}

export function assessHeat(maxTemperatureCelsius: number, language: Language): VerificationOutcome {
  const category = classifyHeat(maxTemperatureCelsius)
  const label = pickText(HAZARD_CATEGORY_LABELS[category], language)
  const summary = pickText(HAZARD_TEXT.heat, language, {
    temp: maxTemperatureCelsius.toFixed(1),
    category: label,
  })
  const status: EvidenceStatus = category === 'normal' ? 'clear' : 'warning'
  const finding = { kind: 'weather' as const, id: 'weather-heat', status, summary }
  return toOutcome({ ...finding, warningAction: HAZARD_TEXT.heatAction }, language)
}

export function assessAirQuality(
  pm25: number,
  pm10: number,
  language: Language,
): VerificationOutcome {
  const reading = computeCpcbAqi(pm25, pm10)
  const category = pickText(HAZARD_CATEGORY_LABELS[reading.category], language)
  const values = { index: reading.index, category, pm25: Math.round(pm25), pm10: Math.round(pm10) }
  const summary = pickText(HAZARD_TEXT.airQuality, language, values)
  const status: EvidenceStatus = isUnhealthyAqi(reading.category) ? 'warning' : 'clear'
  const finding = { kind: 'airQuality' as const, id: 'air-quality', status, summary }
  return toOutcome({ ...finding, warningAction: HAZARD_TEXT.airQualityAction }, language)
}

export interface NearbyEarthquake {
  magnitude: number
  place: string
  distanceKm: number
}

export function assessEarthquakes(
  quakes: NearbyEarthquake[],
  radiusKm: number,
  language: Language,
): VerificationOutcome {
  const strongest = [...quakes].sort((left, right) => right.magnitude - left.magnitude)[0]
  const id = 'earthquake-recent'
  if (!strongest) {
    const summary = pickText(HAZARD_TEXT.quakeNone, language, { radius: radiusKm })
    return toOutcome({ kind: 'earthquake', id, status: 'clear', summary }, language)
  }
  const magnitude = strongest.magnitude.toFixed(1)
  const values = { magnitude, distance: Math.round(strongest.distanceKm), place: strongest.place }
  const summary = pickText(HAZARD_TEXT.quakeFound, language, values)
  const finding = { kind: 'earthquake' as const, id, status: 'warning' as const, summary }
  return toOutcome({ ...finding, warningAction: HAZARD_TEXT.quakeAction }, language)
}

/** Marks a hazard check as not done, either because the source failed or no location was shared. */
export function assessUnchecked(
  kind: HazardKind,
  reason: 'unavailable' | 'needsLocation',
  language: Language,
): VerificationOutcome {
  const isUnavailable = reason === 'unavailable'
  const template = isUnavailable ? HAZARD_TEXT.unavailable : HAZARD_TEXT.needsLocation
  const summary = pickText(template, language, { source: HAZARD_SOURCES[kind].name })
  const status: EvidenceStatus = isUnavailable ? 'unavailable' : 'unverified'
  return toOutcome({ kind, id: `${kind}-unchecked`, status, summary }, language)
}
