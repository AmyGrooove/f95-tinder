import { useMutation, useQueryClient } from '@tanstack/react-query'

import { QUERY_KEYS } from '@entities/shared/static/QUERY_KEYS'
import { fetchData } from '@shared/functions/api/fetchData'
import { isMongoObjectId } from '@shared/functions/checks/isMongoObjectId'

const deleteUserItem = async (itemId: string) => {
  if (!isMongoObjectId(itemId)) {
    throw new Error('Invalid item ID')
  }

  return fetchData<void>({
    credentials: 'include',
    method: 'DELETE',
    path: `/item/${itemId}/user`,
  })
}

const useDeleteUserItem = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteUserItem,
    onSuccess: (_response, itemId) =>
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.item.detail(itemId),
      }),
  })
}

export { deleteUserItem, useDeleteUserItem }
