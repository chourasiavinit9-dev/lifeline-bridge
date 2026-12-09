// Example pill definitions (label, input type, demo location); their texts load on first tap from exampleTexts.ts.
import type { DictionaryKey } from '@/lib/i18n/dictionary'
import type { Coordinates } from '@/lib/types/bridgeTypes'

export type ExampleId =
  'medicines' | 'voice-hindi' | 'photo' | 'accident' | 'traffic' | 'flood' | 'heat' | 'rumour'

export interface ExampleInput {
  id: ExampleId
  labelKey: DictionaryKey
  inputType: 'text' | 'voice' | 'photo' | 'location'
  location?: Coordinates
}

const MUMBAI: Coordinates = { latitude: 19.076, longitude: 72.8777 }
const DELHI: Coordinates = { latitude: 28.6139, longitude: 77.209 }

export const EXAMPLE_INPUTS: readonly ExampleInput[] = [
  {
    id: 'medicines',
    labelKey: 'exampleMedicines',
    inputType: 'text',
  },
  {
    id: 'voice-hindi',
    labelKey: 'exampleVoiceHindi',
    inputType: 'voice',
  },
  {
    id: 'photo',
    labelKey: 'examplePhoto',
    inputType: 'photo',
  },
  {
    id: 'accident',
    labelKey: 'exampleAccident',
    inputType: 'text',
    location: MUMBAI,
  },
  {
    id: 'traffic',
    labelKey: 'exampleTraffic',
    inputType: 'location',
    location: MUMBAI,
  },
  {
    id: 'flood',
    labelKey: 'exampleFlood',
    inputType: 'location',
    location: MUMBAI,
  },
  {
    id: 'heat',
    labelKey: 'exampleHeat',
    inputType: 'location',
    location: DELHI,
  },
  {
    id: 'rumour',
    labelKey: 'exampleRumour',
    inputType: 'text',
  },
]
