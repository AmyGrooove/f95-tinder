import { useMutation, useQueryClient } from '@tanstack/react-query'

import { QUERY_KEYS } from '@entities/shared/static/QUERY_KEYS'
import { fetchData } from '@shared/functions/api/fetchData'
import { isMongoObjectId } from '@shared/functions/checks/isMongoObjectId'

import type { IPostAttemptProps } from '../types/IPostAttemptProps'

const postAttempt = async (props: IPostAttemptProps) => {
  const { itemId, body } = props

  if (!isMongoObjectId(itemId)) {
    throw new Error('Invalid item ID')
  }

  return fetchData<void>({
    body,
    credentials: 'include',
    method: 'POST',
    path: `/item/${itemId}/user/attempts`,
  })
}

const usePostAttempt = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: postAttempt,
    onSuccess: (_response, variables) => {
      const { itemId } = variables

      return queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.item.detail(itemId),
      })
    },
  })
}

export { postAttempt, usePostAttempt }
