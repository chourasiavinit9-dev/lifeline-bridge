// Curated emergency rules (English, Hindi and Hinglish phrases); every group in a rule must match for it to fire.
import { EMERGENCY_NUMBERS } from '@/lib/constants/emergencyNumbers'
import type { EmergencyRuleId, LocalizedText } from '@/lib/types/bridgeTypes'

export interface EmergencyRule {
  id: EmergencyRuleId
  /** Each inner list is one group; the rule fires only when every group has a matching phrase. */
  phraseGroups: RegExp[][]
  title: LocalizedText
  firstAction: LocalizedText
  emergencyNumber: string
}

const AMBULANCE = EMERGENCY_NUMBERS.ambulance
const ALL_EMERGENCIES = EMERGENCY_NUMBERS.allEmergencies

export const EMERGENCY_RULES: readonly EmergencyRule[] = [
  {
    id: 'notBreathing',
    phraseGroups: [[/not breathing/, /stopped breathing/, /no pulse/, /सांस नहीं/, /saans nahi/]],
    title: { en: 'Not breathing', hi: 'सांस नहीं ले रहे' },
    firstAction: {
      en: 'Call 108 now and start chest compressions: hard and fast in the centre of the chest.',
      hi: 'अभी 108 पर कॉल करें और छाती के बीच में ज़ोर से और तेज़ी से दबाना शुरू करें।',
    },
    emergencyNumber: AMBULANCE,
  },
  {
    id: 'unconscious',
    phraseGroups: [[/unconscious/, /unresponsive/, /passed out/, /fainted/, /बेहोश/, /behosh/]],
    title: { en: 'Unconscious person', hi: 'व्यक्ति बेहोश है' },
    firstAction: {
      en: 'Call 108. Check breathing; if breathing, roll them onto their side.',
      hi: '108 पर कॉल करें। सांस जांचें; सांस चल रही हो तो उन्हें करवट पर लिटाएं।',
    },
    emergencyNumber: AMBULANCE,
  },
  {
    id: 'chestPain',
    phraseGroups: [
      [
        /chest pain/,
        /pain in (?:the |my |his |her )?chest/,
        /heart attack/,
        /सीने में दर्द/,
        /seene me dard/,
      ],
    ],
    title: { en: 'Possible heart attack', hi: 'संभावित दिल का दौरा' },
    firstAction: {
      en: 'Call 108. Keep the person seated and calm; do not let them walk.',
      hi: '108 पर कॉल करें। व्यक्ति को बैठाकर शांत रखें; चलने न दें।',
    },
    emergencyNumber: AMBULANCE,
  },
  {
    id: 'strokeSigns',
    phraseGroups: [
      [
        /face (?:is )?droop/,
        /slurred speech/,
        /(?<!heat |sun )\bstroke\b/,
        /one side (?:is )?weak/,
        /लकवा/,
        /मुंह टेढ़ा/,
      ],
    ],
    title: { en: 'Possible stroke', hi: 'संभावित लकवा (स्ट्रोक)' },
    firstAction: {
      en: 'Call 108 and note the time symptoms started. Do not give food or water.',
      hi: '108 पर कॉल करें और लक्षण शुरू होने का समय नोट करें। खाना या पानी न दें।',
    },
    emergencyNumber: AMBULANCE,
  },
  {
    id: 'heavyBleeding',
    phraseGroups: [
      [
        /heavy bleeding/,
        /bleeding heavily/,
        /won'?t stop bleeding/,
        /lots of blood/,
        /खून बह/,
        /khoon beh/,
      ],
    ],
    title: { en: 'Heavy bleeding', hi: 'बहुत ज़्यादा खून बहना' },
    firstAction: {
      en: 'Call 108. Press firmly on the wound with a clean cloth and keep pressing.',
      hi: '108 पर कॉल करें। साफ़ कपड़े से घाव पर ज़ोर से दबाएं और दबाए रखें।',
    },
    emergencyNumber: AMBULANCE,
  },
  {
    id: 'selfHarm',
    phraseGroups: [
      [/suicid/, /kill myself/, /end my life/, /self[- ]harm/, /आत्महत्या/, /खुद को नुकसान/],
    ],
    title: { en: 'Risk of self-harm', hi: 'खुद को नुकसान पहुंचाने का खतरा' },
    firstAction: {
      en: 'Call 112 now, or Tele-MANAS 14416. Stay with the person and remove anything harmful.',
      hi: 'अभी 112 या टेली-मानस 14416 पर कॉल करें। व्यक्ति के साथ रहें और खतरनाक चीज़ें हटा दें।',
    },
    emergencyNumber: ALL_EMERGENCIES,
  },
  {
    id: 'roadAccidentInjury',
    phraseGroups: [
      [/accident/, /crash/, /collision/, /hit by/, /दुर्घटना/, /हादसा/],
      [/injur/, /hurt/, /bleeding/, /wounded/, /fracture/, /घायल/, /चोट/],
    ],
    title: { en: 'Road accident with injuries', hi: 'घायलों के साथ सड़क दुर्घटना' },
    firstAction: {
      en: 'Call 112. Turn on hazard lights, keep traffic away and do not move the injured unless in danger.',
      hi: '112 पर कॉल करें। खतरे की बत्ती जलाएं, ट्रैफ़िक दूर रखें और घायल को तब तक न हिलाएं जब तक खतरा न हो।',
    },
    emergencyNumber: ALL_EMERGENCIES,
  },
  {
    id: 'heatstroke',
    phraseGroups: [[/heat ?stroke/, /sun ?stroke/, /लू लग/, /loo lag/]],
    title: { en: 'Possible heatstroke', hi: 'संभावित लू लगना' },
    firstAction: {
      en: 'Call 108. Move them to shade and cool them with water and fanning.',
      hi: '108 पर कॉल करें। छाया में ले जाएं और पानी व हवा से ठंडा करें।',
    },
    emergencyNumber: AMBULANCE,
  },
  {
    id: 'imminentDanger',
    phraseGroups: [
      [/trapped/, /drowning/, /gas leak/, /building collaps/, /fire (?:is )?spreading/, /फंसे/, /डूब/],
    ],
    title: { en: 'Immediate danger to life', hi: 'जान को तुरंत खतरा' },
    firstAction: {
      en: 'Call 112. Get everyone to a safe place first; do not go back inside.',
      hi: '112 पर कॉल करें। पहले सबको सुरक्षित जगह ले जाएं; वापस अंदर न जाएं।',
    },
    emergencyNumber: ALL_EMERGENCIES,
  },
]
