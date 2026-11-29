import { useMutation, useQueryClient } from '@tanstack/react-query'

import { QUERY_KEYS } from '@entities/shared/static/QUERY_KEYS'
import { fetchData } from '@shared/functions/api/fetchData'
import { isMongoObjectId } from '@shared/functions/checks/isMongoObjectId'

import type { IPatchAttemptProps } from '../types/IPatchAttemptProps'

const patchAttempt = async (props: IPatchAttemptProps) => {
  const { itemId, attemptId, body } = props

  if (!isMongoObjectId(itemId)) {
    throw new Error('Invalid item ID')
  }

  if (!isMongoObjectId(attemptId)) {
    throw new Error('Invalid attempt ID')
  }

  return fetchData<void>({
    body,
    credentials: 'include',
    method: 'PATCH',
    path: `/item/${itemId}/user/attempts/${attemptId}`,
  })
}

const usePatchAttempt = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: patchAttempt,
    onSuccess: (_response, variables) => {
      const { itemId } = variables

      return queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.item.detail(itemId),
      })
    },
  })
}

export { patchAttempt, usePatchAttempt }
