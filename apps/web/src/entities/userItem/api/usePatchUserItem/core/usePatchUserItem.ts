import { useMutation, useQueryClient } from '@tanstack/react-query'

import { QUERY_KEYS } from '@entities/shared/static/QUERY_KEYS'
import { fetchData } from '@shared/functions/api/fetchData'
import { isMongoObjectId } from '@shared/functions/checks/isMongoObjectId'

import type { IPatchUserItemProps } from '../types/IPatchUserItemProps'

const patchUserItem = async (props: IPatchUserItemProps) => {
  const { itemId, body } = props

  if (!isMongoObjectId(itemId)) {
    throw new Error('Invalid item ID')
  }

  return fetchData<void>({
    body,
    credentials: 'include',
    method: 'PATCH',
    path: `/item/${itemId}/user`,
  })
}

const usePatchUserItem = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: patchUserItem,
    onSuccess: (_response, variables) => {
      const { itemId } = variables

      return queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.item.detail(itemId),
      })
    },
  })
}

export { patchUserItem, usePatchUserItem }
