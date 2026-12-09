// Curated public-safety actions for each civic event, summarised from NDMA guidance, in English and Hindi.
import { ACTION_URGENCY } from '@/lib/constants/actionUrgency'
import { pickText } from '@/lib/i18n/localizedText'
import type {
  ActionKind,
  CivicEventKind,
  Evidence,
  Language,
  LocalizedText,
  ProposedAction,
  VerificationOutcome,
} from '@/lib/types/bridgeTypes'

interface GuidanceStep {
  kind: ActionKind
  text: LocalizedText
}

const NDMA_SOURCE = 'NDMA public safety guidance'
const NDMA_SOURCE_URL = 'https://ndma.gov.in/'

const CIVIC_GUIDANCE: Record<CivicEventKind, GuidanceStep[]> = {
  accident: [
    {
      kind: 'call',
      text: {
        en: 'Call 112 and give the exact location and number of injured.',
        hi: '112 पर कॉल करें और सटीक जगह व घायलों की संख्या बताएं।',
      },
    },
    {
      kind: 'avoid',
      text: {
        en: 'Do not move injured people unless there is fire or traffic danger.',
        hi: 'आग या ट्रैफ़िक का खतरा न हो तो घायलों को न हिलाएं।',
      },
    },
  ],
  traffic: [
    {
      kind: 'do',
      text: {
        en: 'Take another route or delay your trip; stay away from the jammed or blocked stretch.',
        hi: 'दूसरा रास्ता लें या यात्रा टालें; जाम या बंद हिस्से से दूर रहें।',
      },
    },
    {
      kind: 'do',
      text: {
        en: 'Let emergency vehicles pass: move to the side as soon as it is safe and leave a clear lane.',
        hi: 'आपातकालीन वाहनों को निकलने दें: सुरक्षित होते ही किनारे हटें और एक लेन खाली छोड़ें।',
      },
    },
  ],
  flood: [
    {
      kind: 'avoid',
      text: {
        en: 'Do not walk or drive through flood water; 15 cm of moving water can knock you down.',
        hi: 'बाढ़ के पानी में न चलें न गाड़ी चलाएं; 15 सेमी बहता पानी भी गिरा सकता है।',
      },
    },
    {
      kind: 'do',
      text: {
        en: 'Move to higher ground and switch off electricity at the main switch.',
        hi: 'ऊंची जगह पर जाएं और मुख्य स्विच से बिजली बंद करें।',
      },
    },
  ],
  fire: [
    {
      kind: 'call',
      text: {
        en: 'Call 101 (fire) and leave the building by the stairs, not the lift.',
        hi: '101 (फायर) पर कॉल करें और लिफ्ट नहीं, सीढ़ियों से बाहर निकलें।',
      },
    },
    {
      kind: 'do',
      text: {
        en: 'Stay low under smoke and cover your nose with a wet cloth.',
        hi: 'धुएं में नीचे झुककर चलें और गीले कपड़े से नाक ढकें।',
      },
    },
  ],
  heat: [
    {
      kind: 'do',
      text: {
        en: 'Drink water often, stay in shade from 12 to 4 pm and check on elderly neighbours.',
        hi: 'बार-बार पानी पिएं, दोपहर 12 से 4 बजे तक छाया में रहें और बुज़ुर्ग पड़ोसियों का ध्यान रखें।',
      },
    },
  ],
  earthquake: [
    {
      kind: 'do',
      text: {
        en: 'Drop, cover and hold on; after shaking stops, move to open ground away from buildings.',
        hi: 'झुकें, ढकें और पकड़ें; झटके रुकने पर इमारतों से दूर खुली जगह पर जाएं।',
      },
    },
  ],
  rumour: [
    {
      kind: 'check',
      text: {
        en: 'Do not forward the message until a trusted source confirms it.',
        hi: 'किसी भरोसेमंद स्रोत की पुष्टि तक संदेश आगे न भेजें।',
      },
    },
  ],
  airQuality: [
    {
      kind: 'do',
      text: {
        en: 'Limit outdoor activity and use an N95 mask if you must go out.',
        hi: 'बाहर की गतिविधि कम करें और बाहर जाना ज़रूरी हो तो N95 मास्क पहनें।',
      },
    },
  ],
}

const GUIDANCE_EVIDENCE_TEXT = {
  en: 'Curated public-safety steps for: {events}.',
  hi: 'इनके लिए क्यूरेटेड सुरक्षा कदम: {events}।',
}

function buildGuidanceActions(
  events: CivicEventKind[],
  evidenceId: string,
  language: Language,
): ProposedAction[] {
  return events.flatMap((event) =>
    CIVIC_GUIDANCE[event].map((step, stepIndex) => ({
      id: `guidance-${event}-${stepIndex}`,
      kind: step.kind,
      text: pickText(step.text, language),
      evidenceIds: [evidenceId],
      urgency: ACTION_URGENCY.guidance,
    })),
  )
}

/** Returns the curated steps for every detected civic event, plus one evidence item naming the source. */
export function buildCivicGuidance(
  events: CivicEventKind[],
  language: Language,
): VerificationOutcome {
  if (events.length === 0) return { evidence: [], actions: [], ledger: [] }
  const id = 'civic-guidance'
  const summary = pickText(GUIDANCE_EVIDENCE_TEXT, language, { events: events.join(', ') })
  const evidence: Evidence = {
    id,
    kind: 'curatedGuidance',
    status: 'confirmed',
    source: NDMA_SOURCE,
    sourceUrl: NDMA_SOURCE_URL,
    summary,
  }
  return {
    evidence: [evidence],
    actions: buildGuidanceActions(events, id, language),
    ledger: [{ stage: 'verification', label: summary, outcome: 'pass', source: NDMA_SOURCE }],
  }
}
