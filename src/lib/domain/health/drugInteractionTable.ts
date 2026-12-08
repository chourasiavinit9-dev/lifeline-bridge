// Curated drug-interaction pairs with bilingual warnings, summarised from FDA prescribing information (DailyMed).
import type { Ingredient } from '@/lib/domain/health/medicineCatalog'
import type { LocalizedText } from '@/lib/types/bridgeTypes'

type InteractionSeverity = 'major' | 'moderate'

export interface DrugInteraction {
  pair: [Ingredient, Ingredient]
  severity: InteractionSeverity
  warning: LocalizedText
}

export const INTERACTION_SOURCE = 'Curated interaction table (FDA labels via DailyMed)'
export const INTERACTION_SOURCE_URL = 'https://dailymed.nlm.nih.gov/dailymed/'

export const DRUG_INTERACTIONS: readonly DrugInteraction[] = [
  {
    pair: ['warfarin', 'aspirin'],
    severity: 'major',
    warning: {
      en: 'Warfarin with aspirin sharply raises the risk of serious bleeding.',
      hi: 'वारफेरिन के साथ एस्पिरिन से गंभीर खून बहने का खतरा बहुत बढ़ जाता है।',
    },
  },
  {
    pair: ['warfarin', 'ibuprofen'],
    severity: 'major',
    warning: {
      en: 'Warfarin with ibuprofen raises the risk of stomach and other bleeding.',
      hi: 'वारफेरिन के साथ आइबुप्रोफेन से पेट और अन्य जगह खून बहने का खतरा बढ़ता है।',
    },
  },
  {
    pair: ['sildenafil', 'nitrate'],
    severity: 'major',
    warning: {
      en: 'Sildenafil with a nitrate can cause a dangerous drop in blood pressure.',
      hi: 'सिल्डेनाफिल के साथ नाइट्रेट से ब्लड प्रेशर खतरनाक रूप से गिर सकता है।',
    },
  },
  {
    pair: ['simvastatin', 'clarithromycin'],
    severity: 'major',
    warning: {
      en: 'Clarithromycin with simvastatin can cause severe muscle damage.',
      hi: 'क्लैरिथ्रोमाइसिन के साथ सिमवास्टैटिन से मांसपेशियों को गंभीर नुकसान हो सकता है।',
    },
  },
  {
    pair: ['ssri', 'tramadol'],
    severity: 'major',
    warning: {
      en: 'An SSRI antidepressant with tramadol can cause serotonin syndrome or seizures.',
      hi: 'एसएसआरआई दवा के साथ ट्रामाडोल से सेरोटोनिन सिंड्रोम या दौरे हो सकते हैं।',
    },
  },
  {
    pair: ['methotrexate', 'trimethoprim'],
    severity: 'major',
    warning: {
      en: 'Trimethoprim with methotrexate can cause dangerous blood toxicity.',
      hi: 'ट्राइमेथोप्रिम के साथ मेथोट्रेक्सेट से खून में खतरनाक विषाक्तता हो सकती है।',
    },
  },
  {
    pair: ['digoxin', 'amiodarone'],
    severity: 'major',
    warning: {
      en: 'Amiodarone raises digoxin levels and can cause digoxin toxicity.',
      hi: 'एमियोडेरोन से डिगॉक्सिन का स्तर बढ़कर विषाक्तता हो सकती है।',
    },
  },
  {
    pair: ['lithium', 'ibuprofen'],
    severity: 'major',
    warning: {
      en: 'Ibuprofen raises lithium levels and can cause lithium toxicity.',
      hi: 'आइबुप्रोफेन से लिथियम का स्तर बढ़कर विषाक्तता हो सकती है।',
    },
  },
  {
    pair: ['lisinopril', 'spironolactone'],
    severity: 'moderate',
    warning: {
      en: 'Lisinopril with spironolactone can raise potassium to unsafe levels.',
      hi: 'लिसिनोप्रिल के साथ स्पिरोनोलैक्टोन से पोटैशियम असुरक्षित स्तर तक बढ़ सकता है।',
    },
  },
  {
    pair: ['clopidogrel', 'omeprazole'],
    severity: 'moderate',
    warning: {
      en: 'Omeprazole can weaken the clot-preventing effect of clopidogrel.',
      hi: 'ओमेप्राज़ोल क्लोपिडोग्रेल के थक्का रोकने वाले असर को कमज़ोर कर सकता है।',
    },
  },
  {
    pair: ['aspirin', 'ibuprofen'],
    severity: 'moderate',
    warning: {
      en: 'Ibuprofen with aspirin raises stomach-bleeding risk and can blunt aspirin’s heart protection.',
      hi: 'आइबुप्रोफेन के साथ एस्पिरिन से पेट में खून बहने का खतरा बढ़ता है और एस्पिरिन का हृदय-लाभ घट सकता है।',
    },
  },
]
