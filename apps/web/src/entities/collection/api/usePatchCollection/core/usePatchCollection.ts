import { useMutation, useQueryClient } from '@tanstack/react-query'

import { QUERY_KEYS } from '@entities/shared/static/QUERY_KEYS'
import { fetchData } from '@shared/functions/api/fetchData'
import { isMongoObjectId } from '@shared/functions/checks/isMongoObjectId'

import type { IPatchCollectionProps } from '../types/IPatchCollectionProps'

const patchCollection = async (props: IPatchCollectionProps) => {
  const { collectionId, body } = props

  if (!isMongoObjectId(collectionId)) {
    throw new Error('Invalid collection ID')
  }

  return fetchData<void>({
    body,
    credentials: 'include',
    method: 'PATCH',
    path: `/collections/${collectionId}`,
  })
}

const usePatchCollection = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: patchCollection,
    onSuccess: (_response, variables) => {
      const { collectionId } = variables

      return queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.collection.detail(collectionId),
      })
    },
  })
}

export { patchCollection, usePatchCollection }
