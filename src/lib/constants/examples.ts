// Example inputs for each input type, used by the example pills (one tap fills the workbench).
import type { DictionaryKey } from '@/lib/i18n/dictionary'
import type { Coordinates } from '@/lib/types/bridgeTypes'

export interface ExampleInput {
  id: string
  labelKey: DictionaryKey
  inputType: 'text' | 'voice' | 'photo' | 'location'
  text: string
  location?: Coordinates
}

const MUMBAI: Coordinates = { latitude: 19.076, longitude: 72.8777 }
const DELHI: Coordinates = { latitude: 28.6139, longitude: 77.209 }

export const EXAMPLE_INPUTS: readonly ExampleInput[] = [
  {
    id: 'medicines',
    labelKey: 'exampleMedicines',
    inputType: 'text',
    text: 'Dadaji 78 yrs, sugar + BP. Taking Warf 5 mg daily, Ecosprin 75 after lunch, Dolo 650 for fever since 2 days, also Combiflam sometimes. Feeling dizzy.',
  },
  {
    id: 'voice-hindi',
    labelKey: 'exampleVoiceHindi',
    inputType: 'voice',
    text: 'पापा को सीने में दर्द हो रहा है, पसीना आ रहा है और सांस फूल रही है।',
  },
  {
    id: 'photo',
    labelKey: 'examplePhoto',
    inputType: 'photo',
    text: 'Photo of my mother’s prescription',
  },
  {
    id: 'accident',
    labelKey: 'exampleAccident',
    inputType: 'text',
    text: 'Bike accident on the flyover near Sion. Rider injured, bleeding from the head, traffic jam building up.',
    location: MUMBAI,
  },
  {
    id: 'flood',
    labelKey: 'exampleFlood',
    inputType: 'location',
    text: 'Heavy rain since morning, water entering ground floor and the underpass is flooded. Should we move?',
    location: MUMBAI,
  },
  {
    id: 'heat',
    labelKey: 'exampleHeat',
    inputType: 'location',
    text: 'Extreme heat today, labourer at our site is confused and very hot, not sweating.',
    location: DELHI,
  },
  {
    id: 'rumour',
    labelKey: 'exampleRumour',
    inputType: 'text',
    text: 'WhatsApp forward: "Drinking hot water with lemon cures dengue in 2 days, no need for hospital." Is this true?',
  },
]

/** Lines drawn onto the generated prescription image for the photo example. */
export const EXAMPLE_PRESCRIPTION_LINES: readonly string[] = [
  'Rx  Dr. Example Clinic',
  'Tab. Warfarin 5 mg - once daily',
  'Tab. Ecosprin 75 mg - after lunch',
  'Tab. Brufen 400 mg - if pain',
]
