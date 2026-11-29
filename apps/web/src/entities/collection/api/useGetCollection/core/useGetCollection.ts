import { useQuery } from '@tanstack/react-query'

import { QUERY_KEYS } from '@entities/shared/static/QUERY_KEYS'
import { fetchData } from '@shared/functions/api/fetchData'
import { isMongoObjectId } from '@shared/functions/checks/isMongoObjectId'
import { isNil } from '@shared/functions/checks/isNil'
import { isObject } from '@shared/functions/checks/isObject'

import { COLLECTION_VERSION_HEADER } from '../static/COLLECTION_VERSION_HEADER'
import type { ICollectionResponse } from '../types/ICollectionResponse'

const getCollection = async (collectionId: string, signal?: AbortSignal) => {
  if (!isMongoObjectId(collectionId)) {
    throw new Error('Invalid collection ID')
  }

  const collection = await fetchData<ICollectionResponse>({
    credentials: 'include',
    path: `/collections/${collectionId}`,
    signal,
    readResponse: async (response) => {
      const { headers } = response
      const versionHeader = headers.get(COLLECTION_VERSION_HEADER)

      if (isNil(versionHeader) || !/^\d+$/.test(versionHeader)) {
        throw new Error('Invalid collection version')
      }

      const version = Number(versionHeader)

      if (!Number.isSafeInteger(version)) {
        throw new Error('Invalid collection version')
      }

      const body = (await response.json()) as Omit<
        ICollectionResponse,
        'version'
      >

      if (!isObject(body)) {
        throw new Error('Invalid collection response')
      }

      return { ...body, version }
    },
  })

  if (isNil(collection)) {
    throw new Error('Collection response is empty')
  }

  return collection
}

const useGetCollection = (collectionId: string) => {
  return useQuery({
    gcTime: 0,
    queryKey: QUERY_KEYS.collection.detail(collectionId),
    queryFn: (context) => {
      const { signal } = context

      return getCollection(collectionId, signal)
    },
    staleTime: 0,
  })
}

export { getCollection, useGetCollection }
