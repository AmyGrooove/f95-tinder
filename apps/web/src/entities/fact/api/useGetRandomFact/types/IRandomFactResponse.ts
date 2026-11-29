interface IRandomFactAuthor {
  userId: string
  username: string
  displayName: string
  avatarUrl: string | null
}

interface IRandomFactResponse {
  factId: string
  text: { ru: string | null; en: string | null }
  author: IRandomFactAuthor | null
}

export type { IRandomFactResponse }
