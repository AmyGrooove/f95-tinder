const QUERY_KEYS = {
  account: {
    whoami: ['account', 'whoami'],
  },
  auth: {
    sessions: ['auth', 'sessions'],
  },
  fact: {
    random: ['fact', 'random'],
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
