// Verifies a medicine list against the curated catalog: known interactions, duplicate ingredients, unknown names.
import { ACTION_URGENCY } from '@/lib/constants/actionUrgency'
import {
  DRUG_INTERACTIONS,
  INTERACTION_SOURCE,
  INTERACTION_SOURCE_URL,
} from '@/lib/domain/health/drugInteractionTable'
import { findCatalogEntry, type Ingredient } from '@/lib/domain/health/medicineCatalog'
import { pickText } from '@/lib/i18n/localizedText'
import type {
  Evidence,
  EvidenceStatus,
  Language,
  ProposedAction,
  VerificationOutcome,
} from '@/lib/types/bridgeTypes'

interface ResolvedMedicine {
  typedName: string
  ingredients: Ingredient[]
}

const MEDICINE_TEXT = {
  duplicate: {
    en: '{names} all contain {ingredient}. Taking them together risks an overdose.',
    hi: '{names} सभी में {ingredient} है। इन्हें साथ लेने से ओवरडोज़ का खतरा है।',
  },
  unknown: {
    en: 'Not in the curated table, so not checked: {names}. Ask a pharmacist.',
    hi: 'क्यूरेटेड तालिका में नहीं, इसलिए जांचा नहीं गया: {names}। फार्मासिस्ट से पूछें।',
  },
  clear: {
    en: 'No known interaction among {count} checked medicines in the curated table.',
    hi: 'क्यूरेटेड तालिका में जांची गई {count} दवाओं में कोई ज्ञात इंटरैक्शन नहीं मिला।',
  },
  avoid: {
    en: 'Do not take the flagged medicines together until a doctor or pharmacist confirms it is safe.',
    hi: 'डॉक्टर या फार्मासिस्ट की पुष्टि तक चिह्नित दवाएं साथ न लें।',
  },
  carryList: {
    en: 'Keep this medicine list with you and show it to any doctor treating you.',
    hi: 'यह दवा सूची साथ रखें और इलाज करने वाले डॉक्टर को दिखाएं।',
  },
  ledger: {
    en: 'Medicines checked: {known} known, {unknown} not in table, {warnings} warnings',
    hi: 'दवाएं जांची गईं: {known} ज्ञात, {unknown} तालिका में नहीं, {warnings} चेतावनियां',
  },
}

type MedicineEvidenceKind = 'drugInteraction' | 'duplicateIngredient' | 'medicineCatalog'

function catalogEvidence(
  kind: MedicineEvidenceKind,
  id: string,
  status: EvidenceStatus,
  summary: string,
): Evidence {
  return {
    id,
    kind,
    status,
    source: INTERACTION_SOURCE,
    sourceUrl: INTERACTION_SOURCE_URL,
    summary,
  }
}

function resolveMedicines(typedNames: string[]): { known: ResolvedMedicine[]; unknown: string[] } {
  const known: ResolvedMedicine[] = []
  const unknown: string[] = []
  for (const typedName of typedNames) {
    const entry = findCatalogEntry(typedName)
    if (entry) known.push({ typedName, ingredients: entry.ingredients })
    else unknown.push(typedName)
  }
  return { known, unknown }
}

function namesContaining(known: ResolvedMedicine[], ingredient: Ingredient): string[] {
  return known
    .filter((medicine) => medicine.ingredients.includes(ingredient))
    .map((medicine) => medicine.typedName)
}

function findInteractionEvidence(known: ResolvedMedicine[], language: Language): Evidence[] {
  return DRUG_INTERACTIONS.flatMap((interaction) => {
    const [first, second] = interaction.pair
    const involved = [...namesContaining(known, first), ...namesContaining(known, second)]
    const hasBoth =
      namesContaining(known, first).length > 0 && namesContaining(known, second).length > 0
    if (!hasBoth) return []
    const summary = `${[...new Set(involved)].join(' + ')}: ${pickText(interaction.warning, language)}`
    return [
      catalogEvidence('drugInteraction', `interaction-${first}-${second}`, 'warning', summary),
    ]
  })
}

function findDuplicateEvidence(known: ResolvedMedicine[], language: Language): Evidence[] {
  const allIngredients = [...new Set(known.flatMap((medicine) => medicine.ingredients))]
  return allIngredients.flatMap((ingredient) => {
    const names = namesContaining(known, ingredient)
    if (names.length < 2) return []
    const summary = pickText(MEDICINE_TEXT.duplicate, language, {
      names: names.join(', '),
      ingredient,
    })
    return [catalogEvidence('duplicateIngredient', `duplicate-${ingredient}`, 'warning', summary)]
  })
}

function buildCoverageEvidence(
  known: number,
  unknown: string[],
  hasWarnings: boolean,
  language: Language,
): Evidence[] {
  const evidence: Evidence[] = []
  if (unknown.length > 0) {
    const summary = pickText(MEDICINE_TEXT.unknown, language, { names: unknown.join(', ') })
    evidence.push(catalogEvidence('medicineCatalog', 'medicine-unknown', 'unverified', summary))
  }
  if (!hasWarnings && known > 1) {
    evidence.push(
      catalogEvidence(
        'medicineCatalog',
        'medicine-clear',
        'clear',
        pickText(MEDICINE_TEXT.clear, language, { count: known }),
      ),
    )
  }
  return evidence
}

function buildMedicineActions(warnings: Evidence[], language: Language): ProposedAction[] {
  const carryList = {
    id: 'carry-medicine-list',
    kind: 'do' as const,
    evidenceIds: [],
    urgency: ACTION_URGENCY.guidance,
  }
  const actions: ProposedAction[] = [
    { ...carryList, text: pickText(MEDICINE_TEXT.carryList, language) },
  ]
  if (warnings.length === 0) return actions
  const evidenceIds = warnings.map((warning) => warning.id)
  const avoid = {
    id: 'avoid-flagged-medicines',
    kind: 'avoid' as const,
    evidenceIds,
    urgency: ACTION_URGENCY.warning,
  }
  return [{ ...avoid, text: pickText(MEDICINE_TEXT.avoid, language) }, ...actions]
}

function buildMedicineLedger(
  counts: Record<string, number>,
  hasWarnings: boolean,
  language: Language,
) {
  const label = pickText(MEDICINE_TEXT.ledger, language, counts)
  const outcome = hasWarnings ? ('warning' as const) : ('pass' as const)
  return [{ stage: 'verification' as const, label, outcome, source: INTERACTION_SOURCE }]
}

/** Checks typed medicine names for interactions and duplicates; unknown names are flagged, never guessed. */
export function verifyMedicines(typedNames: string[], language: Language): VerificationOutcome {
  if (typedNames.length === 0) return { evidence: [], actions: [], ledger: [] }
  const { known, unknown } = resolveMedicines(typedNames)
  const warnings = [
    ...findInteractionEvidence(known, language),
    ...findDuplicateEvidence(known, language),
  ]
  const hasWarnings = warnings.length > 0
  const counts = { known: known.length, unknown: unknown.length, warnings: warnings.length }
  return {
    evidence: [...warnings, ...buildCoverageEvidence(known.length, unknown, hasWarnings, language)],
    actions: buildMedicineActions(warnings, language),
    ledger: buildMedicineLedger(counts, hasWarnings, language),
  }
}
