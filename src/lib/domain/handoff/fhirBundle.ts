// Builds a draft FHIR R4 "collection" Bundle (medicines, conditions, symptoms, interaction issues) for clinicians.
import type { BridgePlan } from '@/lib/types/bridgeTypes'

type FhirResource = Record<string, unknown>

interface BundleOptions {
  createId: () => string
  issuedAt: string
}

const PATIENT_REFERENCE_ID = 'patient'

function entry(fullUrl: string, resource: FhirResource) {
  return { fullUrl, resource }
}

function buildClinicalResources(plan: BridgePlan, subject: { reference: string }): FhirResource[] {
  const medications = plan.facts.medicines.map((medicine) => ({
    resourceType: 'MedicationStatement',
    status: 'recorded',
    medication: { concept: { text: medicine } },
    subject,
  }))
  const conditions = plan.facts.conditions.map((condition) => ({
    resourceType: 'Condition',
    note: [{ text: 'Reported by the patient or a bystander; not clinically confirmed.' }],
    code: { text: condition },
    subject,
  }))
  const symptoms = plan.facts.symptoms.map((symptom) => ({
    resourceType: 'Observation',
    status: 'preliminary',
    code: { text: symptom },
    subject,
  }))
  return [...medications, ...conditions, ...symptoms]
}

function buildDetectedIssues(plan: BridgePlan, subject: { reference: string }): FhirResource[] {
  return plan.evidence
    .filter(
      (evidenceItem) =>
        evidenceItem.kind === 'drugInteraction' || evidenceItem.kind === 'duplicateIngredient',
    )
    .map((evidenceItem) => ({
      resourceType: 'DetectedIssue',
      status: 'preliminary',
      severity: 'high',
      detail: evidenceItem.summary,
      subject,
    }))
}

/** Returns the Bundle as pretty JSON; the patient is anonymous and every resource is marked draft/preliminary. */
export function buildFhirBundle(plan: BridgePlan, options: BundleOptions): string {
  const patientUrl = `urn:uuid:${options.createId()}`
  const subject = { reference: patientUrl }
  const patient = { resourceType: 'Patient', id: PATIENT_REFERENCE_ID, active: true }
  const resources = [
    ...buildClinicalResources(plan, subject),
    ...buildDetectedIssues(plan, subject),
  ]
  const bundle = {
    resourceType: 'Bundle',
    type: 'collection',
    timestamp: options.issuedAt,
    meta: {
      tag: [{ code: 'draft', display: 'Draft from LifeLine Bridge, not clinically verified' }],
    },
    entry: [
      entry(patientUrl, patient),
      ...resources.map((resource) => entry(`urn:uuid:${options.createId()}`, resource)),
    ],
  }
  return JSON.stringify(bundle, null, 2)
}
