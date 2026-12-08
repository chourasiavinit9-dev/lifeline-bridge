// Builds a draft CAP 1.2 (Common Alerting Protocol) XML alert for civic events; status is always "Draft".
import type { BridgePlan, CivicEventKind, Coordinates } from '@/lib/types/bridgeTypes'

const CAP_CATEGORY: Record<CivicEventKind, string> = {
  accident: 'Transport',
  traffic: 'Transport',
  flood: 'Met',
  fire: 'Fire',
  heat: 'Met',
  earthquake: 'Geo',
  rumour: 'Safety',
  airQuality: 'Env',
}
const AREA_RADIUS_KM = 1
const COORDINATE_DECIMALS = 4
const MAX_INSTRUCTIONS = 3

interface CapOptions {
  identifier: string
  issuedAt: Date
  location?: Coordinates
}

/** Escapes the five XML special characters. */
export function escapeXml(text: string): string {
  return text.replace(/[<>&'"]/g, (character) => `&#${character.charCodeAt(0)};`)
}

/** CAP requires an explicit offset instead of "Z". */
function formatCapTime(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, '+00:00')
}

function buildArea(location: Coordinates | undefined): string {
  if (!location) return '<area><areaDesc>Location not shared</areaDesc></area>'
  const circle = `${location.latitude.toFixed(COORDINATE_DECIMALS)},${location.longitude.toFixed(COORDINATE_DECIMALS)} ${AREA_RADIUS_KM}`
  return `<area><areaDesc>Reported location</areaDesc><circle>${circle}</circle></area>`
}

function buildInfo(
  plan: BridgePlan,
  event: CivicEventKind,
  location: Coordinates | undefined,
): string {
  const isEmergency = plan.status === 'emergency'
  const instruction = plan.actions
    .slice(0, MAX_INSTRUCTIONS)
    .map((action) => action.text)
    .join(' ')
  return [
    '<info>',
    `<language>en-IN</language><category>${CAP_CATEGORY[event]}</category><event>${event}</event>`,
    `<urgency>${isEmergency ? 'Immediate' : 'Expected'}</urgency><severity>${isEmergency ? 'Severe' : 'Moderate'}</severity>`,
    '<certainty>Possible</certainty>',
    `<headline>${escapeXml(plan.headline)}</headline>`,
    `<description>${escapeXml(plan.facts.summary || plan.sourceText)}</description>`,
    `<instruction>${escapeXml(instruction)}</instruction>`,
    buildArea(location),
    '</info>',
  ].join('')
}

/** Returns CAP 1.2 XML for the plan's first civic event, or undefined when there is none. */
export function buildCapAlert(plan: BridgePlan, options: CapOptions): string | undefined {
  const event = plan.facts.civicEvents[0]
  if (!event) return undefined
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">',
    `<identifier>${escapeXml(options.identifier)}</identifier>`,
    '<sender>lifeline-bridge@draft.invalid</sender>',
    `<sent>${formatCapTime(options.issuedAt)}</sent>`,
    '<status>Draft</status><msgType>Alert</msgType><scope>Private</scope>',
    buildInfo(plan, event, options.location),
    '</alert>',
  ].join('\n')
}
