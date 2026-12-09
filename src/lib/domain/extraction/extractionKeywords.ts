// Keyword vocabulary (English, Hindi, Hinglish) used by the rules-only extractor when Gemini is unavailable.
import type { CivicEventKind } from '@/lib/types/bridgeTypes'

export const SYMPTOM_KEYWORDS: readonly string[] = [
  'chest pain',
  'fever',
  'cough',
  'headache',
  'vomiting',
  'dizziness',
  'breathlessness',
  'shortness of breath',
  'bleeding',
  'rash',
  'diarrhoea',
  'diarrhea',
  'swelling',
  'fatigue',
  'confusion',
  'बुखार',
  'खांसी',
  'सिरदर्द',
  'उल्टी',
  'चक्कर',
  'दस्त',
  'सीने में दर्द',
]

export const CONDITION_KEYWORDS: readonly string[] = [
  'diabetes',
  'hypertension',
  'high blood pressure',
  'asthma',
  'heart disease',
  'kidney disease',
  'pregnant',
  'epilepsy',
  'मधुमेह',
  'शुगर',
  'दमा',
  'गर्भवती',
]

export const CIVIC_EVENT_KEYWORDS: Record<CivicEventKind, readonly string[]> = {
  accident: ['accident', 'crash', 'collision', 'hit by', 'दुर्घटना', 'हादसा'],
  traffic: [
    'traffic',
    'jam',
    'gridlock',
    'road block',
    'roadblock',
    'road is blocked',
    'blocked road',
    'highway blocked',
    'road closed',
    'ambulance stuck',
    'जाम',
    'रास्ता बंद',
    'सड़क बंद',
  ],
  flood: ['flood', 'waterlogging', 'water logging', 'heavy rain', 'बाढ़', 'पानी भर'],
  fire: ['fire', 'smoke', 'burning', 'आग', 'धुआं'],
  heat: ['heatwave', 'heat wave', 'heatstroke', 'extreme heat', 'लू', 'गर्मी'],
  earthquake: ['earthquake', 'tremor', 'quake', 'भूकंप'],
  rumour: ['forward', 'viral', 'whatsapp', 'rumour', 'rumor', 'claim', 'अफवाह'],
  airQuality: ['aqi', 'pollution', 'smog', 'air quality', 'प्रदूषण'],
}

/** Sentence cues that mark a viral claim worth fact-checking. */
export const CLAIM_CUES: readonly string[] = [
  'forward',
  'viral',
  'claim',
  'says',
  'whatsapp',
  'अफवाह',
  'दावा',
]
