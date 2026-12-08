// Curated medicine catalog: generic ingredients and common Indian brand names that map to them.

export type Ingredient =
  | 'paracetamol'
  | 'ibuprofen'
  | 'aspirin'
  | 'warfarin'
  | 'sildenafil'
  | 'nitrate'
  | 'metformin'
  | 'clopidogrel'
  | 'omeprazole'
  | 'lisinopril'
  | 'spironolactone'
  | 'tramadol'
  | 'ssri'
  | 'digoxin'
  | 'amiodarone'
  | 'lithium'
  | 'simvastatin'
  | 'clarithromycin'
  | 'methotrexate'
  | 'trimethoprim'

export interface CatalogEntry {
  /** Lower-case names a person might type: generic first, then brands. */
  names: string[]
  ingredients: Ingredient[]
}

const MEDICINE_CATALOG: readonly CatalogEntry[] = [
  {
    names: ['paracetamol', 'acetaminophen', 'crocin', 'dolo', 'calpol'],
    ingredients: ['paracetamol'],
  },
  { names: ['ibuprofen', 'brufen'], ingredients: ['ibuprofen'] },
  { names: ['combiflam'], ingredients: ['ibuprofen', 'paracetamol'] },
  { names: ['aspirin', 'ecosprin', 'disprin'], ingredients: ['aspirin'] },
  { names: ['warfarin', 'warf', 'uniwarfin'], ingredients: ['warfarin'] },
  { names: ['sildenafil', 'viagra', 'manforce'], ingredients: ['sildenafil'] },
  { names: ['nitroglycerin', 'isosorbide', 'sorbitrate'], ingredients: ['nitrate'] },
  { names: ['metformin', 'glycomet'], ingredients: ['metformin'] },
  { names: ['clopidogrel', 'clopilet', 'plavix'], ingredients: ['clopidogrel'] },
  { names: ['omeprazole', 'omez'], ingredients: ['omeprazole'] },
  { names: ['lisinopril', 'listril'], ingredients: ['lisinopril'] },
  { names: ['spironolactone', 'aldactone'], ingredients: ['spironolactone'] },
  { names: ['tramadol', 'contramal'], ingredients: ['tramadol'] },
  { names: ['ultracet'], ingredients: ['tramadol', 'paracetamol'] },
  {
    names: ['sertraline', 'fluoxetine', 'escitalopram', 'zoloft', 'prozac', 'fludac'],
    ingredients: ['ssri'],
  },
  { names: ['digoxin', 'lanoxin'], ingredients: ['digoxin'] },
  { names: ['amiodarone', 'cordarone'], ingredients: ['amiodarone'] },
  { names: ['lithium', 'lithosun'], ingredients: ['lithium'] },
  { names: ['simvastatin', 'zocor'], ingredients: ['simvastatin'] },
  { names: ['clarithromycin', 'claribid'], ingredients: ['clarithromycin'] },
  { names: ['methotrexate', 'folitrax'], ingredients: ['methotrexate'] },
  { names: ['trimethoprim', 'septran', 'bactrim'], ingredients: ['trimethoprim'] },
]

/** Finds the catalog entry for a typed medicine name such as "Dolo 650" or "Ecosprin 75". */
export function findCatalogEntry(typedName: string): CatalogEntry | undefined {
  const words = typedName
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)
  return MEDICINE_CATALOG.find((entry) => entry.names.some((name) => words.includes(name)))
}

/** Every catalog name, longest first, for scanning raw text. */
export const ALL_MEDICINE_NAMES: readonly string[] = MEDICINE_CATALOG.flatMap(
  (entry) => entry.names,
).sort((left, right) => right.length - left.length)
