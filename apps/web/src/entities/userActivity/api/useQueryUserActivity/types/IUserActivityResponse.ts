import type { TUserItemStatus } from '@entities/userItem/types/TUserItemStatus'

interface IUserActivityTitle {
  ru: string | null
  en: string | null
}

interface IUserActivityCard<TData> {
  title: IUserActivityTitle | null
  posterUrl: string | null
  data: TData
}

interface IUserActivityItemEvent<TType, TData> {
  type: TType
  createdAt: string
  item: IUserActivityCard<TData> & { itemId: string }
}

interface IUserActivityCollectionEvent<TType, TData> {
  type: TType
  createdAt: string
  collection: IUserActivityCard<TData> & { collectionId: string }
}

type TUserActivityEvent =
  | IUserActivityItemEvent<'itemStatus', { status: TUserItemStatus }>
  | IUserActivityItemEvent<'itemRating', { rating: number | null }>
  | IUserActivityItemEvent<'itemFavorite', { isFavorite: boolean }>
  | IUserActivityCollectionEvent<'collectionFollow', { isFollowed: boolean }>
  | IUserActivityCollectionEvent<'collectionRating', { rating: number | null }>
  | IUserActivityCollectionEvent<'collectionFavorite', { isFavorite: boolean }>
  | IUserActivityCollectionEvent<
      'collectionCreated' | 'collectionUpdated',
      Record<string, never>
    >

interface IUserActivityResponse {
  items: TUserActivityEvent[]
  nextCursor: string | null
}

export type { IUserActivityResponse, TUserActivityEvent }
