// IMD rainfall and heat bands and the CPCB air quality index.
import {
  classifyHeat,
  classifyRainfall,
  computeCpcbAqi,
  isUnhealthyAqi,
} from '@/lib/domain/civic/hazardThresholds'

describe('classifyRainfall (IMD)', () => {
  it.each([
    [10, 'belowHeavy'],
    [64.5, 'heavy'],
    [115.6, 'veryHeavy'],
    [204.5, 'extremelyHeavy'],
  ])('%s mm is %s', (millimetres, category) => {
    expect(classifyRainfall(millimetres)).toBe(category)
  })
})

describe('classifyHeat (IMD)', () => {
  it.each([
    [35, 'normal'],
    [41, 'hot'],
    [45, 'heatWave'],
    [47.5, 'severeHeatWave'],
  ])('%s °C is %s', (celsius, category) => {
    expect(classifyHeat(celsius)).toBe(category)
  })
})

describe('computeCpcbAqi', () => {
  it('uses the worse of the PM2.5 and PM10 sub-indices', () => {
    expect(computeCpcbAqi(25, 40)).toEqual({ index: 42, category: 'good' })
    expect(computeCpcbAqi(10, 300)).toMatchObject({ category: 'poor' })
    expect(computeCpcbAqi(200, 50)).toMatchObject({ category: 'veryPoor' })
  })

  it('caps readings above the scale at severe 500', () => {
    expect(computeCpcbAqi(900, 900)).toEqual({ index: 500, category: 'severe' })
  })

  it('treats negative sensor noise as zero', () => {
    expect(computeCpcbAqi(-5, -5)).toEqual({ index: 0, category: 'good' })
  })
})

describe('isUnhealthyAqi', () => {
  it('is true from poor upwards', () => {
    expect(isUnhealthyAqi('moderate')).toBe(false)
    expect(isUnhealthyAqi('poor')).toBe(true)
    expect(isUnhealthyAqi('severe')).toBe(true)
  })
})
