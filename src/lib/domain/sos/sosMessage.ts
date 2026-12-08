// Builds the short SOS text and its WhatsApp/SMS share links; the user always sends it themselves.
import { pickText } from '@/lib/i18n/localizedText'
import type { BridgePlan, Coordinates, Language } from '@/lib/types/bridgeTypes'

const MAX_SITUATION_CHARACTERS = 140
const MAP_ZOOM = 17
const COORDINATE_DECIMALS = 5

const SOS_TEXT = {
  heading: { en: 'SOS from LifeLine Bridge', hi: 'LifeLine Bridge से SOS' },
  situation: { en: 'Situation: {text}', hi: 'स्थिति: {text}' },
  topAction: { en: 'First step: {text}', hi: 'पहला कदम: {text}' },
  location: { en: 'Location: {url}', hi: 'लोकेशन: {url}' },
  noLocation: { en: 'Location: not shared', hi: 'लोकेशन: साझा नहीं की गई' },
  safetyNet: { en: 'If anyone is in danger, call 112.', hi: 'जान को खतरा हो तो 112 पर कॉल करें।' },
}

interface SosMessageInput {
  plan: BridgePlan
  language: Language
  location?: Coordinates
}

/** A public OpenStreetMap pin for the location, readable without any app. */
export function buildLocationUrl(location: Coordinates): string {
  const latitude = location.latitude.toFixed(COORDINATE_DECIMALS)
  const longitude = location.longitude.toFixed(COORDINATE_DECIMALS)
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=${MAP_ZOOM}/${latitude}/${longitude}`
}

function truncate(text: string, maxCharacters: number): string {
  const singleLine = text.replace(/\s+/g, ' ').trim()
  return singleLine.length > maxCharacters
    ? `${singleLine.slice(0, maxCharacters - 1)}…`
    : singleLine
}

/** Situation, first action, location link and the 112 safety line, in the interface language. */
export function buildSosMessage({ plan, language, location }: SosMessageInput): string {
  const situation = truncate(plan.facts.summary || plan.sourceText, MAX_SITUATION_CHARACTERS)
  const topAction = plan.actions[0]?.text
  const locationLine = location
    ? pickText(SOS_TEXT.location, language, { url: buildLocationUrl(location) })
    : pickText(SOS_TEXT.noLocation, language)
  return [
    pickText(SOS_TEXT.heading, language),
    pickText(SOS_TEXT.situation, language, { text: situation }),
    ...(topAction ? [pickText(SOS_TEXT.topAction, language, { text: topAction })] : []),
    locationLine,
    pickText(SOS_TEXT.safetyNet, language),
  ].join('\n')
}

/** Links that open WhatsApp or the SMS app with the message filled in, but not sent. */
export function buildShareLinks(message: string): { whatsappUrl: string; smsUrl: string } {
  const encoded = encodeURIComponent(message)
  return { whatsappUrl: `https://wa.me/?text=${encoded}`, smsUrl: `sms:?&body=${encoded}` }
}
