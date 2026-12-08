// Official hazard thresholds: IMD daily rainfall and heat categories, CPCB National AQI bands for PM2.5/PM10.

export type RainfallCategory = 'belowHeavy' | 'heavy' | 'veryHeavy' | 'extremelyHeavy'
export type HeatCategory = 'normal' | 'hot' | 'heatWave' | 'severeHeatWave'
export type AqiCategory = 'good' | 'satisfactory' | 'moderate' | 'poor' | 'veryPoor' | 'severe'

/** IMD 24-hour rainfall categories in millimetres. */
const IMD_HEAVY_RAIN_MM = 64.5
const IMD_VERY_HEAVY_RAIN_MM = 115.6
const IMD_EXTREMELY_HEAVY_RAIN_MM = 204.5

/** IMD: a heat wave is declared when the actual maximum reaches 45 °C; 47 °C is a severe heat wave. */
const HOT_DAY_CELSIUS = 40
const IMD_HEAT_WAVE_CELSIUS = 45
const IMD_SEVERE_HEAT_WAVE_CELSIUS = 47

export function classifyRainfall(dailyRainMm: number): RainfallCategory {
  if (dailyRainMm >= IMD_EXTREMELY_HEAVY_RAIN_MM) return 'extremelyHeavy'
  if (dailyRainMm >= IMD_VERY_HEAVY_RAIN_MM) return 'veryHeavy'
  if (dailyRainMm >= IMD_HEAVY_RAIN_MM) return 'heavy'
  return 'belowHeavy'
}

export function classifyHeat(maxTemperatureCelsius: number): HeatCategory {
  if (maxTemperatureCelsius >= IMD_SEVERE_HEAT_WAVE_CELSIUS) return 'severeHeatWave'
  if (maxTemperatureCelsius >= IMD_HEAT_WAVE_CELSIUS) return 'heatWave'
  if (maxTemperatureCelsius >= HOT_DAY_CELSIUS) return 'hot'
  return 'normal'
}

interface AqiBand {
  category: AqiCategory
  indexLow: number
  indexHigh: number
  /** CPCB upper concentration bounds for this band, in µg/m³. */
  pm25High: number
  pm10High: number
}

const AQI_BANDS: readonly AqiBand[] = [
  { category: 'good', indexLow: 0, indexHigh: 50, pm25High: 30, pm10High: 50 },
  { category: 'satisfactory', indexLow: 51, indexHigh: 100, pm25High: 60, pm10High: 100 },
  { category: 'moderate', indexLow: 101, indexHigh: 200, pm25High: 90, pm10High: 250 },
  { category: 'poor', indexLow: 201, indexHigh: 300, pm25High: 120, pm10High: 350 },
  { category: 'veryPoor', indexLow: 301, indexHigh: 400, pm25High: 250, pm10High: 430 },
  { category: 'severe', indexLow: 401, indexHigh: 500, pm25High: 380, pm10High: 510 },
]
const MAX_AQI_INDEX = 500

export interface AqiReading {
  index: number
  category: AqiCategory
}

function computeSubIndex(
  concentration: number,
  readUpperBound: (band: AqiBand) => number,
): AqiReading {
  let lowerBound = 0
  for (const band of AQI_BANDS) {
    const upperBound = readUpperBound(band)
    if (concentration <= upperBound) {
      const ratio = (concentration - lowerBound) / (upperBound - lowerBound)
      const index = Math.round(band.indexLow + ratio * (band.indexHigh - band.indexLow))
      return { index, category: band.category }
    }
    lowerBound = upperBound
  }
  return { index: MAX_AQI_INDEX, category: 'severe' }
}

/** CPCB AQI: the higher of the PM2.5 and PM10 sub-indices decides the category. */
export function computeCpcbAqi(pm25: number, pm10: number): AqiReading {
  const fromPm25 = computeSubIndex(Math.max(0, pm25), (band) => band.pm25High)
  const fromPm10 = computeSubIndex(Math.max(0, pm10), (band) => band.pm10High)
  return fromPm25.index >= fromPm10.index ? fromPm25 : fromPm10
}

/** Categories that should change what people do outdoors. */
export function isUnhealthyAqi(category: AqiCategory): boolean {
  return category === 'poor' || category === 'veryPoor' || category === 'severe'
}
