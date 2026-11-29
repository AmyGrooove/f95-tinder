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
} as const

export { QUERY_KEYS }
