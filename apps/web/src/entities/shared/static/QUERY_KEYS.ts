const QUERY_KEYS = {
  account: {
    whoami: ['account', 'whoami'],
  },
  auth: {
    sessions: ['auth', 'sessions'],
  },
  collection: {
    detail: (collectionId: string) =>
      ['collection', 'detail', collectionId.toLowerCase()] as const,
  },
  fact: {
    random: ['fact', 'random'],
  },
  item: {
    detail: (itemId: string) =>
      ['item', 'detail', itemId.toLowerCase()] as const,
  },
  job: {
    status: (jobId: string) => ['job', 'status', jobId] as const,
  },
  recommendation: {
    preferences: ['recommendation', 'preferences'],
  },
  user: {
    profile: (userId: string) => ['user', 'profile', userId] as const,
  },
} as const

export { QUERY_KEYS }
