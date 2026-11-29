import type { TItemType } from '@entities/item/types/TItemType'
import type { TLibraryStatus } from '@entities/userItem/types/TLibraryStatus'

interface IRecommendationViewer {
  status: TLibraryStatus | null
  rating: number | null
}

interface IRecommendationCard {
  itemId: string
  type: TItemType
  title: {
    ru: string | null
    en: string | null
  }
  posterUrl: string | null
  ratingAverage: number | null
  viewer: IRecommendationViewer
}

interface IRecommendationsResponse {
  items: IRecommendationCard[]
  nextCursor: string | null
}

export type { IRecommendationsResponse }
