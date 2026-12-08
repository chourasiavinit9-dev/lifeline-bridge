// Google Fact Check Tools client: published reviews for a claim (needs FACT_CHECK_API_KEY).
import 'server-only'
import type { ClaimReview } from '@/lib/domain/civic/factCheckEvidence'
import { buildServiceUrl } from '@/lib/server/external/externalEndpoints'
import { fetchValidatedJson } from '@/lib/server/external/fetchValidatedJson'
import { factCheckResponseSchema } from '@/lib/schemas/externalApiSchemas'

const MAX_REVIEWS = 3
const MAX_QUERY_CHARACTERS = 200

/** Returns reviews for the claim, an empty list when none exist, or null when unconfigured or failed. */
export async function searchClaimReviews(claim: string): Promise<ClaimReview[] | null> {
  const apiKey = process.env.FACT_CHECK_API_KEY
  if (!apiKey) return null
  const url = buildServiceUrl('factCheck', '/v1alpha1/claims:search', {
    query: claim.slice(0, MAX_QUERY_CHARACTERS),
    pageSize: MAX_REVIEWS,
    key: apiKey,
  })
  const outcome = await fetchValidatedJson(url, factCheckResponseSchema, {
    serviceName: 'fact-check',
  })
  if (outcome.kind === 'failed') return null
  const reviews = (outcome.data.claims ?? []).flatMap((entry) => entry.claimReview ?? [])
  return reviews.slice(0, MAX_REVIEWS).map((review) => ({
    publisher: review.publisher?.name ?? 'Unknown publisher',
    rating: review.textualRating ?? 'Unrated',
    url: review.url,
  }))
}
