import { useMutation, useQueryClient } from '@tanstack/react-query'

import { QUERY_KEYS } from '@entities/shared/static/QUERY_KEYS'
import { fetchData } from '@shared/functions/api/fetchData'

import { SESSION_ID_PATTERN } from '../static/SESSION_ID_PATTERN'

const deleteSession = async (sessionId: string) => {
  if (!SESSION_ID_PATTERN.test(sessionId)) {
    throw new Error('Invalid session ID')
  }

  return fetchData<void>({
    credentials: 'include',
    method: 'DELETE',
    path: `/auth/session/${sessionId}`,
  })
}

const useDeleteSession = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteSession,
    onSuccess: async () => {
      await Promise.all([
        queryClient.resetQueries({ queryKey: QUERY_KEYS.auth.sessions }),
        queryClient.resetQueries({ queryKey: QUERY_KEYS.account.whoami }),
      ])
    },
  })
}

export { deleteSession, useDeleteSession }
