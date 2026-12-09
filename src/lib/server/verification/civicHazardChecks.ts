// Live civic checks: weather and air quality (Open-Meteo), quakes (USGS), traffic (TomTom), rumours (Fact Check).
import 'server-only'
import { EARTHQUAKE_RADIUS_KM } from '@/lib/constants/limits'
import { assessClaim, assessClaimUnchecked } from '@/lib/domain/civic/factCheckEvidence'
import {
  assessAirQuality,
  assessEarthquakes,
  assessHeat,
  assessRainfall,
  assessUnchecked,
  type HazardKind,
} from '@/lib/domain/civic/hazardEvidence'
import { assessTraffic, assessTrafficUnchecked } from '@/lib/domain/civic/trafficEvidence'
import { combineOutcomes } from '@/lib/domain/plan/verificationOutcome'
import { searchClaimReviews } from '@/lib/server/external/factCheckClient'
import { getCurrentAirQuality, getDailyWeather } from '@/lib/server/external/openMeteoClient'
import { searchTrafficIncidents } from '@/lib/server/external/tomtomClient'
import { getNearbyEarthquakes } from '@/lib/server/external/usgsClient'
import type {
  CivicEventKind,
  Coordinates,
  ExtractedFacts,
  Language,
  VerificationOutcome,
} from '@/lib/types/bridgeTypes'

const MAX_CLAIMS_CHECKED = 2

interface CheckContext {
  language: Language
  location?: Coordinates
}

async function checkWeather(events: CivicEventKind[], location: Coordinates, language: Language) {
  const weather = await getDailyWeather(location)
  if (!weather) return [assessUnchecked('weather', 'unavailable', language)]
  const outcomes: VerificationOutcome[] = []
  if (events.includes('flood')) outcomes.push(assessRainfall(weather.rainMm, language))
  if (events.includes('heat')) outcomes.push(assessHeat(weather.maxTemperatureCelsius, language))
  return outcomes
}

async function checkAirQuality(location: Coordinates, language: Language) {
  const reading = await getCurrentAirQuality(location)
  return reading
    ? assessAirQuality(reading.pm25, reading.pm10, language)
    : assessUnchecked('airQuality', 'unavailable', language)
}

async function checkEarthquakes(location: Coordinates, language: Language) {
  const quakes = await getNearbyEarthquakes(location, EARTHQUAKE_RADIUS_KM)
  return quakes
    ? assessEarthquakes(quakes, EARTHQUAKE_RADIUS_KM, language)
    : assessUnchecked('earthquake', 'unavailable', language)
}

async function checkClaims(claims: string[], language: Language): Promise<VerificationOutcome[]> {
  return Promise.all(
    claims.slice(0, MAX_CLAIMS_CHECKED).map(async (claim, claimIndex) => {
      const search = await searchClaimReviews(claim)
      return search.kind === 'reviews'
        ? assessClaim(claim, claimIndex, search.reviews, language)
        : assessClaimUnchecked({ claim, claimIndex, reason: search.kind, language })
    }),
  )
}

async function checkTraffic({ language, location }: CheckContext): Promise<VerificationOutcome[]> {
  const search = await searchTrafficIncidents(location)
  return [
    search.kind === 'incidents'
      ? assessTraffic(search.incidents, search.radiusKm, language)
      : assessTrafficUnchecked(search.kind, language),
  ]
}

interface HazardCheck {
  kind: HazardKind
  neededBy: CivicEventKind[]
  run: (
    events: CivicEventKind[],
    location: Coordinates,
    language: Language,
  ) => Promise<VerificationOutcome[]>
}

const HAZARD_CHECKS: readonly HazardCheck[] = [
  { kind: 'weather', neededBy: ['flood', 'heat'], run: checkWeather },
  {
    kind: 'airQuality',
    neededBy: ['airQuality', 'fire', 'heat'],
    run: async (_events, location, language) => [await checkAirQuality(location, language)],
  },
  {
    kind: 'earthquake',
    neededBy: ['earthquake'],
    run: async (_events, location, language) => [await checkEarthquakes(location, language)],
  },
]

/** Without a location, each needed check is reported as "share your location" instead of being skipped silently. */
function planLocationChecks(
  events: CivicEventKind[],
  context: CheckContext,
): Promise<VerificationOutcome[]>[] {
  const { language, location } = context
  const needed = HAZARD_CHECKS.filter((check) =>
    check.neededBy.some((event) => events.includes(event)),
  )
  return needed.map((check) =>
    location
      ? check.run(events, location, language)
      : Promise.resolve([assessUnchecked(check.kind, 'needsLocation', language)]),
  )
}

/** Runs only the live checks the detected events need, all in parallel; failures become flagged evidence. */
export async function verifyCivicHazards(
  facts: ExtractedFacts,
  context: CheckContext,
): Promise<VerificationOutcome> {
  const checks = planLocationChecks(facts.civicEvents, context)
  if (facts.civicEvents.includes('traffic')) checks.push(checkTraffic(context))
  if (facts.civicEvents.includes('rumour') && facts.claims.length > 0) {
    checks.push(checkClaims(facts.claims, context.language))
  }
  return combineOutcomes((await Promise.all(checks)).flat())
}
