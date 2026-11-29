import type { TItemType } from '@entities/item/types/TItemType'
import type { TUserItemStatus } from '@entities/userItem/types/TUserItemStatus'

interface ICollectionItemsText {
  ru: string | null
  en: string | null
}

interface ICollectionItemViewer {
  status: TUserItemStatus
  rating: number | null
}

interface ICollectionItem {
  itemId: string
  type: TItemType
  title: ICollectionItemsText
  posterUrl: string | null
  note: string | null
  ratingAverage: number | null
  viewer: ICollectionItemViewer | null
}

interface ICollectionItemsGroupBlock {
  type: 'group'
  blockId: string
  title: ICollectionItemsText | null
  description: ICollectionItemsText | null
  items: ICollectionItem[]
}

interface ICollectionItemsTextBlock {
  type: 'text'
  content: ICollectionItemsText
}

interface ICollectionItemsMetadata {
  label: ICollectionItemsText
  description: ICollectionItemsText
}

interface ICollectionItemsResponse {
  nextCursor: string | null
  blocks: (ICollectionItemsGroupBlock | ICollectionItemsTextBlock)[]

  items?: ICollectionItem[]
  metadata?: ICollectionItemsMetadata
}

export type { ICollectionItemsResponse }
