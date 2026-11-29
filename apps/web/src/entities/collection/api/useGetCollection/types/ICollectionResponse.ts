import type { TCollectionType } from '@entities/collection/types/TCollectionType'

interface ICollectionLanguageText {
  ru: string | null
  en: string | null
}

interface ICollectionAuthor {
  userId: string
  username: string
  avatarUrl: string | null
  displayName: string
}

interface ICollectionGroupBlock {
  blockId: string
  type: 'group'
  title: ICollectionLanguageText | null
  description: ICollectionLanguageText | null
}

interface ICollectionTextBlock {
  blockId: string
  type: 'text'
  content: ICollectionLanguageText
}

interface ICollectionSummary {
  itemCount: number
  ratingAverage: number | null
  ratingsCount: number
  favoritesCount: number
}

interface ICollectionViewer {
  isFavorite: boolean
  isFollowed: boolean
  rating: number | null
  isHidden: boolean
  progress: number
}

interface ICollectionResponse {
  author: ICollectionAuthor | null
  isSiteCollection: boolean
  type: TCollectionType
  title: ICollectionLanguageText
  description: ICollectionLanguageText
  posterUrl: string | null
  blocks: (ICollectionGroupBlock | ICollectionTextBlock)[]
  createdAt: string
  updatedAt: string
  summary: ICollectionSummary
  version: number

  viewer?: ICollectionViewer
}

export type { ICollectionResponse }
