// Example texts and the generated prescription lines, loaded only when someone taps an example pill.
import type { ExampleId } from '@/lib/constants/examples'

export const EXAMPLE_TEXTS: Record<ExampleId, string> = {
  medicines:
    'Dadaji 78 yrs, sugar + BP. Taking Warf 5 mg daily, Ecosprin 75 after lunch, Dolo 650 for fever since 2 days, also Combiflam sometimes. Feeling dizzy.',
  'voice-hindi': 'पापा को सीने में दर्द हो रहा है, पसीना आ रहा है और सांस फूल रही है।',
  photo: 'Photo of my mother’s prescription',
  accident:
    'Bike accident on the flyover near Sion. Rider injured, bleeding from the head, traffic jam building up.',
  traffic:
    'Jam on Western Express Highway near Andheri, road blocked and an ambulance is stuck behind us.',
  flood:
    'Heavy rain since morning, water entering ground floor and the underpass is flooded. Should we move?',
  heat: 'Extreme heat today, labourer at our site is confused and very hot, not sweating.',
  rumour:
    'WhatsApp forward: "Drinking hot water with lemon cures dengue in 2 days, no need for hospital." Is this true?',
}

/** Lines drawn onto the generated prescription image for the photo example. */
export const EXAMPLE_PRESCRIPTION_LINES: readonly string[] = [
  'Rx  Dr. Example Clinic',
  'Tab. Warfarin 5 mg - once daily',
  'Tab. Ecosprin 75 mg - after lunch',
  'Tab. Brufen 400 mg - if pain',
]
