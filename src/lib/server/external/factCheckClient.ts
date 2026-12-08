// Google Fact Check Tools client: published reviews for a claim (needs FACT_CHECK_API_KEY).
import 'server-only'
import { readServerEnv } from '@/lib/server/serverEnv'
import type { ClaimReview } from '@/lib/domain/civic/factCheckEvidence'
import { buildServiceUrl } from '@/lib/server/external/externalEndpoints'
import { fetchValidatedJson } from '@/lib/server/external/fetchValidatedJson'
import { factCheckResponseSchema } from '@/lib/schemas/externalApiSchemas'

const MAX_REVIEWS = 3
const MAX_QUERY_CHARACTERS = 200

export type ClaimSearchOutcome =
  { kind: 'reviews'; reviews: ClaimReview[] } | { kind: 'notConfigured' } | { kind: 'failed' }

/** Reviews for the claim (possibly none), or why the search could not run, so the UI can say which. */
export async function searchClaimReviews(claim: string): Promise<ClaimSearchOutcome> {
  const apiKey = readServerEnv().FACT_CHECK_API_KEY
  if (!apiKey) return { kind: 'notConfigured' }
  const url = buildServiceUrl('factCheck', '/v1alpha1/claims:search', {
    query: claim.slice(0, MAX_QUERY_CHARACTERS),
    pageSize: MAX_REVIEWS,
    key: apiKey,
  })
  const outcome = await fetchValidatedJson(url, factCheckResponseSchema, {
    serviceName: 'fact-check',
  })
  if (outcome.kind === 'failed') return { kind: 'failed' }
  const reviews = (outcome.data.claims ?? []).flatMap((entry) => entry.claimReview ?? [])
  const mapped = reviews.slice(0, MAX_REVIEWS).map((review) => ({
    publisher: review.publisher?.name ?? 'Unknown publisher',
    rating: review.textualRating ?? 'Unrated',
    url: review.url,
  }))
  return { kind: 'reviews', reviews: mapped }
}
