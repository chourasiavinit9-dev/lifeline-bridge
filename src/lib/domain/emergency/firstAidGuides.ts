// First aid: curated, cited steps per emergency rule (general guidance, not medical advice) in the plan's language.
import { pickText } from '@/lib/i18n/localizedText'
import type {
  EmergencyMatch,
  EmergencyRuleId,
  FirstAidGuide,
  Language,
  LocalizedText,
} from '@/lib/types/bridgeTypes'

interface FirstAidEntry {
  steps: LocalizedText[]
  source: string
  sourceUrl: string
}

const RED_CROSS = {
  source: 'Indian Red Cross Society first-aid guidance',
  sourceUrl: 'https://www.indianredcross.org/',
}
const AHA = {
  source: 'American Heart Association CPR guidance',
  sourceUrl: 'https://cpr.heart.org/',
}
const NDMA = { source: 'NDMA heat-wave guidelines', sourceUrl: 'https://ndma.gov.in/' }
const TELE_MANAS = {
  source: 'Tele-MANAS, Ministry of Health (14416)',
  sourceUrl: 'https://telemanas.mohfw.gov.in/',
}

const CALL_AMBULANCE: LocalizedText = {
  en: 'Call 108 (ambulance) or 112 now.',
  hi: 'अभी 108 (एम्बुलेंस) या 112 पर कॉल करें।',
}
const CALL_ALL: LocalizedText = { en: 'Call 112 now.', hi: 'अभी 112 पर कॉल करें।' }

export const FIRST_AID_TABLE: Record<EmergencyRuleId, FirstAidEntry> = {
  notBreathing: {
    ...AHA,
    steps: [
      CALL_AMBULANCE,
      {
        en: 'Lay them on their back on a firm surface.',
        hi: 'उन्हें किसी सख्त सतह पर पीठ के बल लिटाएं।',
      },
      {
        en: 'Push hard and fast in the centre of the chest, 100 to 120 times a minute.',
        hi: 'छाती के बीच में ज़ोर से और तेज़ी से दबाएं, एक मिनट में 100 से 120 बार।',
      },
      {
        en: 'Keep going until help arrives or they start breathing.',
        hi: 'मदद आने या सांस शुरू होने तक जारी रखें।',
      },
    ],
  },
  unconscious: {
    ...RED_CROSS,
    steps: [
      CALL_AMBULANCE,
      { en: 'Check for breathing for up to 10 seconds.', hi: '10 सेकंड तक सांस जांचें।' },
      {
        en: 'If breathing, roll them onto their side with the head tilted back.',
        hi: 'सांस चल रही हो तो सिर पीछे झुकाकर करवट पर लिटाएं।',
      },
      {
        en: 'If not breathing, start chest compressions.',
        hi: 'सांस न चल रही हो तो छाती दबाना शुरू करें।',
      },
    ],
  },
  chestPain: {
    ...RED_CROSS,
    steps: [
      CALL_AMBULANCE,
      {
        en: 'Sit them down, loosen tight clothing and keep them calm.',
        hi: 'बैठाएं, तंग कपड़े ढीले करें और शांत रखें।',
      },
      { en: 'Do not let them walk or climb stairs.', hi: 'उन्हें चलने या सीढ़ियां चढ़ने न दें।' },
      {
        en: 'If they stop breathing, start chest compressions.',
        hi: 'सांस रुक जाए तो छाती दबाना शुरू करें।',
      },
    ],
  },
  strokeSigns: {
    ...RED_CROSS,
    steps: [
      CALL_AMBULANCE,
      {
        en: 'Note the time the symptoms started; doctors need it.',
        hi: 'लक्षण शुरू होने का समय नोट करें; डॉक्टरों को इसकी ज़रूरत होगी।',
      },
      { en: 'Give nothing to eat or drink.', hi: 'कुछ भी खाने-पीने को न दें।' },
      { en: 'Lay them on their side if they are drowsy.', hi: 'नींद आ रही हो तो करवट पर लिटाएं।' },
    ],
  },
  heavyBleeding: {
    ...RED_CROSS,
    steps: [
      CALL_AMBULANCE,
      { en: 'Press firmly on the wound with a clean cloth.', hi: 'साफ़ कपड़े से घाव पर ज़ोर से दबाएं।' },
      {
        en: 'If blood soaks through, add more cloth on top; do not lift the first one.',
        hi: 'खून रिसे तो ऊपर और कपड़ा रखें; पहला कपड़ा न हटाएं।',
      },
      {
        en: 'Raise the injured limb if it is not broken.',
        hi: 'हड्डी न टूटी हो तो घायल अंग ऊपर उठाएं।',
      },
    ],
  },
  selfHarm: {
    ...TELE_MANAS,
    steps: [
      {
        en: 'Call 112 now, or Tele-MANAS 14416 for free 24x7 support.',
        hi: 'अभी 112 पर, या मुफ़्त 24x7 सहायता के लिए टेली-मानस 14416 पर कॉल करें।',
      },
      {
        en: 'Stay with the person; do not leave them alone.',
        hi: 'व्यक्ति के साथ रहें; उन्हें अकेला न छोड़ें।',
      },
      {
        en: 'Remove medicines, blades or anything they could use to hurt themselves.',
        hi: 'दवाएं, ब्लेड या नुकसान पहुंचाने वाली चीज़ें हटा दें।',
      },
      { en: 'Listen calmly without judging.', hi: 'बिना आलोचना के शांति से सुनें।' },
    ],
  },
  roadAccidentInjury: {
    ...RED_CROSS,
    steps: [
      CALL_ALL,
      {
        en: 'Make the scene safe: hazard lights on, stop traffic if you safely can.',
        hi: 'जगह सुरक्षित करें: खतरे की बत्ती जलाएं, सुरक्षित हो तो ट्रैफ़िक रोकें।',
      },
      {
        en: 'Do not remove a rider’s helmet or move the injured unless there is fire.',
        hi: 'हेलमेट न उतारें और आग न हो तो घायल को न हिलाएं।',
      },
      {
        en: 'Press on any bleeding wound with a clean cloth.',
        hi: 'खून बहते घाव पर साफ़ कपड़े से दबाएं।',
      },
    ],
  },
  heatstroke: {
    ...NDMA,
    steps: [
      CALL_AMBULANCE,
      { en: 'Move them to shade or a cool room.', hi: 'उन्हें छाया या ठंडे कमरे में ले जाएं।' },
      {
        en: 'Cool them with wet cloths and fanning; put cold packs in armpits and groin.',
        hi: 'गीले कपड़ों और पंखे से ठंडा करें; बगल और जांघ के पास ठंडी पट्टी रखें।',
      },
      {
        en: 'Give sips of water only if they are fully awake.',
        hi: 'पूरी तरह होश में हों तभी घूंट-घूंट पानी दें।',
      },
    ],
  },
  imminentDanger: {
    ...RED_CROSS,
    steps: [
      CALL_ALL,
      { en: 'Get everyone out to an open, safe place.', hi: 'सबको खुली, सुरक्षित जगह पर ले जाएं।' },
      { en: 'Do not go back inside for belongings.', hi: 'सामान लेने वापस अंदर न जाएं।' },
      {
        en: 'Tell responders exactly who is still inside and where.',
        hi: 'बचाव दल को बताएं कि अंदर कौन और कहां फंसा है।',
      },
    ],
  },
}

/** One guide per fired rule, in rule order; every guide starts with the call-for-help step. */
export function buildFirstAidGuides(
  emergencies: EmergencyMatch[],
  language: Language,
): FirstAidGuide[] {
  return emergencies.map((match) => {
    const entry = FIRST_AID_TABLE[match.ruleId]
    return {
      ruleId: match.ruleId,
      title: match.title,
      steps: entry.steps.map((step) => pickText(step, language)),
      source: entry.source,
      sourceUrl: entry.sourceUrl,
    }
  })
}
