// Turns Google Fact Check Tools results for a rumour into evidence; claims without reviews stay flagged unverified.
import { ACTION_URGENCY } from '@/lib/constants/actionUrgency'
import { pickText } from '@/lib/i18n/localizedText'
import type { Evidence, Language, VerificationOutcome } from '@/lib/types/bridgeTypes'

const FACT_CHECK_SOURCE = 'Google Fact Check Tools'
const FACT_CHECK_SOURCE_URL = 'https://toolbox.google.com/factcheck/explorer'
const MAX_CLAIM_PREVIEW = 80

export interface ClaimReview {
  publisher: string
  rating: string
  url: string
}

const FACT_CHECK_TEXT = {
  reviewed: {
    en: '“{claim}” was rated “{rating}” by {publisher}.',
    hi: '“{claim}” को {publisher} ने “{rating}” बताया।',
  },
  notFound: {
    en: 'No published fact-check found for “{claim}”. Treat it as unverified.',
    hi: '“{claim}” की कोई प्रकाशित फ़ैक्ट-चेक नहीं मिली। इसे अपुष्ट मानें।',
  },
  unchecked: {
    en: 'Fact-checking was not available for “{claim}”. Treat it as unverified.',
    hi: '“{claim}” के लिए फ़ैक्ट-चेक उपलब्ध नहीं था। इसे अपुष्ट मानें।',
  },
  reviewedAction: {
    en: 'Reply to the sender with the fact-check link and do not forward the claim.',
    hi: 'भेजने वाले को फ़ैक्ट-चेक लिंक भेजें और दावा आगे न भेजें।',
  },
}

function previewClaim(claim: string): string {
  return claim.length > MAX_CLAIM_PREVIEW ? `${claim.slice(0, MAX_CLAIM_PREVIEW)}…` : claim
}

/** Every fact-check result is a warning in the ledger: a reviewed claim is disputed, an unreviewed one unknown. */
function outcomeWithEvidence(
  evidence: Evidence,
  actions: VerificationOutcome['actions'],
): VerificationOutcome {
  const ledgerEntry = {
    stage: 'verification' as const,
    label: evidence.summary,
    outcome: 'warning' as const,
  }
  return { evidence: [evidence], actions, ledger: [{ ...ledgerEntry, source: FACT_CHECK_SOURCE }] }
}

function buildReviewedOutcome(
  id: string,
  claim: string,
  review: ClaimReview,
  language: Language,
): VerificationOutcome {
  const values = { claim: previewClaim(claim), rating: review.rating, publisher: review.publisher }
  const summary = pickText(FACT_CHECK_TEXT.reviewed, language, values)
  const source = `${FACT_CHECK_SOURCE}: ${review.publisher}`
  const evidence: Evidence = {
    id,
    kind: 'factCheck',
    status: 'warning',
    source,
    sourceUrl: review.url,
    summary,
  }
  const text = pickText(FACT_CHECK_TEXT.reviewedAction, language)
  return outcomeWithEvidence(evidence, [
    { id: `${id}-action`, kind: 'check', text, evidenceIds: [id], urgency: ACTION_URGENCY.warning },
  ])
}

/** Builds evidence for one claim from its published reviews (the first review wins). */
export function assessClaim(
  claim: string,
  claimIndex: number,
  reviews: ClaimReview[],
  language: Language,
): VerificationOutcome {
  const id = `fact-check-${claimIndex}`
  const firstReview = reviews[0]
  if (firstReview) return buildReviewedOutcome(id, claim, firstReview, language)
  const summary = pickText(FACT_CHECK_TEXT.notFound, language, { claim: previewClaim(claim) })
  const source = FACT_CHECK_SOURCE
  return outcomeWithEvidence(
    {
      id,
      kind: 'factCheck',
      status: 'unverified',
      source,
      sourceUrl: FACT_CHECK_SOURCE_URL,
      summary,
    },
    [],
  )
}

/** Flags a claim as unverified when no API key is configured or the service failed. */
export function assessClaimUnchecked(
  claim: string,
  claimIndex: number,
  language: Language,
): VerificationOutcome {
  const summary = pickText(FACT_CHECK_TEXT.unchecked, language, { claim: previewClaim(claim) })
  const id = `fact-check-${claimIndex}`
  return outcomeWithEvidence(
    { id, kind: 'factCheck', status: 'unavailable', source: FACT_CHECK_SOURCE, summary },
    [],
  )
}
