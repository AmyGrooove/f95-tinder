import type { TTagGroup } from '@entities/tag/types/TTagGroup'

interface ITagName {
  ru: string | null
  en: string | null
}

interface ITagResult {
  tagId: string
  key: string
  group: TTagGroup | null
  name: ITagName
}

interface ITagsResponse {
  items: ITagResult[]
  nextCursor: string | null
}

export type { ITagsResponse }
