// A realistic emergency plan (first aid, evidence, ledger, handoffs) for component and app tests.
import type { BridgePlan } from '@/lib/types/bridgeTypes'
import { buildFacts, buildPlan } from './fixtures'

export function buildEmergencyPlan(overrides: Partial<BridgePlan> = {}): BridgePlan {
  return buildPlan({
    status: 'emergency',
    headline: 'Emergency: call 108 now',
    domains: ['health'],
    sourceText: 'Dad has chest pain. Takes Warf 5 mg and Ecosprin 75.',
    facts: buildFacts({
      medicines: ['Warf 5 mg', 'Ecosprin 75'],
      symptoms: ['chest pain'],
      summary: 'Chest pain',
    }),
    emergencies: [
      {
        ruleId: 'chestPain',
        title: 'Possible heart attack',
        firstAction: 'Call 108.',
        matchedPhrase: 'chest pain',
        emergencyNumber: '108',
      },
    ],
    actions: [
      {
        id: 'emergency-chestPain',
        rank: 1,
        kind: 'call',
        text: 'Call 108. Keep the person seated.',
        evidenceIds: ['rule-chestPain'],
      },
      {
        id: 'avoid-flagged-medicines',
        rank: 2,
        kind: 'avoid',
        text: 'Do not take the flagged medicines together.',
        evidenceIds: ['interaction-warfarin-aspirin'],
      },
    ],
    evidence: [
      {
        id: 'rule-chestPain',
        kind: 'emergencyRule',
        status: 'confirmed',
        source: 'LifeLine emergency rules',
        summary: 'Possible heart attack (“chest pain”)',
      },
      {
        id: 'interaction-warfarin-aspirin',
        kind: 'drugInteraction',
        status: 'warning',
        source: 'Curated interaction table (FDA labels via DailyMed)',
        sourceUrl: 'https://dailymed.nlm.nih.gov/dailymed/',
        summary: 'Warf 5 mg + Ecosprin 75: bleeding risk',
      },
    ],
    ledger: [
      {
        stage: 'rules',
        label: 'Emergency rules checked first: Possible heart attack',
        outcome: 'warning',
        source: 'LifeLine emergency rules',
      },
      {
        stage: 'extraction',
        label: 'Gemini (model-a) read the input: confidence 0.90',
        outcome: 'pass',
        source: 'Google Gemini',
      },
      {
        stage: 'plan',
        label: 'Plan built: emergency, 2 ranked actions',
        outcome: 'warning',
        source: 'LifeLine plan builder',
      },
    ],
    firstAid: [
      {
        ruleId: 'chestPain',
        title: 'Possible heart attack',
        steps: ['Call 108 (ambulance) or 112 now.', 'Sit them down.'],
        source: 'Indian Red Cross Society first-aid guidance',
        sourceUrl: 'https://www.indianredcross.org/',
      },
    ],
    handoffs: { fhirBundleJson: '{"resourceType":"Bundle"}', clinicianPacket: 'payload.signature' },
    ...overrides,
  })
}
