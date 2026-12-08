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
  notConfigured: {
    en: 'Not fact-checked: no fact-check service is configured on this server. Treat “{claim}” as unverified.',
    hi: 'फ़ैक्ट-चेक नहीं हुआ: इस सर्वर पर कोई फ़ैक्ट-चेक सेवा कॉन्फ़िगर नहीं है। “{claim}” को अपुष्ट मानें।',
  },
  failed: {
    en: 'Not fact-checked: the fact-check service could not be reached. Treat “{claim}” as unverified.',
    hi: 'फ़ैक्ट-चेक नहीं हुआ: फ़ैक्ट-चेक सेवा से संपर्क नहीं हो सका। “{claim}” को अपुष्ट मानें।',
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

interface UncheckedClaim {
  claim: string
  claimIndex: number
  reason: 'notConfigured' | 'failed'
  language: Language
}

/** Flags a claim as unverified and says why: no fact-check key configured, or the service failed. */
export function assessClaimUnchecked({
  claim,
  claimIndex,
  reason,
  language,
}: UncheckedClaim): VerificationOutcome {
  const summary = pickText(FACT_CHECK_TEXT[reason], language, { claim: previewClaim(claim) })
  const id = `fact-check-${claimIndex}`
  const status = reason === 'notConfigured' ? 'unverified' : 'unavailable'
  return outcomeWithEvidence(
    { id, kind: 'factCheck', status, source: FACT_CHECK_SOURCE, summary },
    [],
  )
}
