// Bilingual wording for hazard evidence and actions, plus readable labels for each hazard category.
import type {
  AqiCategory,
  HeatCategory,
  RainfallCategory,
} from '@/lib/domain/civic/hazardThresholds'
import type { LocalizedText } from '@/lib/types/bridgeTypes'

type HazardCategory = RainfallCategory | HeatCategory | AqiCategory

export const HAZARD_CATEGORY_LABELS: Record<HazardCategory, LocalizedText> = {
  belowHeavy: { en: 'below heavy', hi: 'भारी से कम' },
  heavy: { en: 'heavy rain', hi: 'भारी बारिश' },
  veryHeavy: { en: 'very heavy rain', hi: 'बहुत भारी बारिश' },
  extremelyHeavy: { en: 'extremely heavy rain', hi: 'अत्यधिक भारी बारिश' },
  normal: { en: 'normal', hi: 'सामान्य' },
  hot: { en: 'hot day', hi: 'गर्म दिन' },
  heatWave: { en: 'heat wave', hi: 'लू' },
  severeHeatWave: { en: 'severe heat wave', hi: 'भीषण लू' },
  good: { en: 'good', hi: 'अच्छा' },
  satisfactory: { en: 'satisfactory', hi: 'संतोषजनक' },
  moderate: { en: 'moderate', hi: 'मध्यम' },
  poor: { en: 'poor', hi: 'खराब' },
  veryPoor: { en: 'very poor', hi: 'बहुत खराब' },
  severe: { en: 'severe', hi: 'गंभीर' },
}

export const HAZARD_TEXT = {
  rain: {
    en: '{mm} mm rain expected today: {category} (IMD heavy-rain threshold 64.5 mm).',
    hi: 'आज {mm} मिमी बारिश अपेक्षित: {category} (IMD भारी बारिश सीमा 64.5 मिमी)।',
  },
  rainAction: {
    en: 'Avoid travel through low-lying roads and underpasses today.',
    hi: 'आज निचली सड़कों और अंडरपास से यात्रा न करें।',
  },
  heat: {
    en: 'Maximum {temp} °C today: {category} (IMD heat-wave threshold 45 °C).',
    hi: 'आज अधिकतम {temp} °C: {category} (IMD लू सीमा 45 °C)।',
  },
  heatAction: {
    en: 'Stay indoors in the afternoon and keep oral rehydration salts ready.',
    hi: 'दोपहर में घर के अंदर रहें और ओआरएस तैयार रखें।',
  },
  airQuality: {
    en: 'CPCB AQI {index} ({category}) from PM2.5 {pm25} and PM10 {pm10} µg/m³.',
    hi: 'CPCB AQI {index} ({category}), PM2.5 {pm25} और PM10 {pm10} µg/m³ से।',
  },
  airQualityAction: {
    en: 'Keep children, elderly people and anyone with asthma indoors.',
    hi: 'बच्चों, बुज़ुर्गों और अस्थमा वालों को घर के अंदर रखें।',
  },
  quakeFound: {
    en: 'M{magnitude} earthquake {distance} km away ({place}) in the last 24 hours.',
    hi: 'पिछले 24 घंटों में {distance} किमी दूर M{magnitude} भूकंप ({place})।',
  },
  quakeNone: {
    en: 'No M2.5+ earthquake within {radius} km in the last 24 hours.',
    hi: 'पिछले 24 घंटों में {radius} किमी के भीतर कोई M2.5+ भूकंप नहीं।',
  },
  quakeAction: {
    en: 'Expect aftershocks: stay out of damaged buildings.',
    hi: 'आफ्टरशॉक की आशंका: क्षतिग्रस्त इमारतों से दूर रहें।',
  },
  unavailable: {
    en: '{source} could not be reached, so this was not verified.',
    hi: '{source} से संपर्क नहीं हो सका, इसलिए इसकी पुष्टि नहीं हुई।',
  },
  needsLocation: {
    en: 'Share your location to check {source} for this area.',
    hi: 'इस क्षेत्र के लिए {source} जांचने हेतु अपनी लोकेशन साझा करें।',
  },
} satisfies Record<string, LocalizedText>
