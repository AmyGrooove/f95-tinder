import type { Types } from "mongoose"

import type {
  IRecommendationCandidateContext,
  IReadRecommendationCandidatesProps,
} from "@endpoints/recommendations/services/recommendationCandidatesService"
import type { IRecommendationTagPreference } from "@endpoints/recommendations/services/recommendationPreferencesService"

interface IReadManualRecommendationCandidatesProps {
  context: IRecommendationCandidateContext
  query: Pick<IReadRecommendationCandidatesProps, "type" | "filter">
  profile: readonly IRecommendationTagPreference[]
  candidateIds: readonly Types.ObjectId[]
  isRatingRequired: boolean
}

export type { IReadManualRecommendationCandidatesProps }
