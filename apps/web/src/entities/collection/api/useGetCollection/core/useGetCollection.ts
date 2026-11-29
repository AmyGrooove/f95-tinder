import { useQuery } from '@tanstack/react-query'

import { DICTIONARY } from '@entities/shared/static/DICTIONARY'
import { QUERY_KEYS } from '@entities/shared/static/QUERY_KEYS'
import { fetchData } from '@shared/functions/api/fetchData'
import { isMongoObjectId } from '@shared/functions/checks/isMongoObjectId'
import { isNil } from '@shared/functions/checks/isNil'
import { isObject } from '@shared/functions/checks/isObject'

import { COLLECTION_VERSION_HEADER } from '../static/COLLECTION_VERSION_HEADER'
import type { ICollectionResponse } from '../types/ICollectionResponse'

const getCollection = async (collectionId: string, signal?: AbortSignal) => {
  if (!isMongoObjectId(collectionId)) {
    throw new Error(DICTIONARY.apiErrors.invalidCollectionId)
  }

  const collection = await fetchData<ICollectionResponse>({
    credentials: 'include',
    path: `/collections/${collectionId}`,
    signal,
    readResponse: async (response) => {
      const { headers } = response
      const versionHeader = headers.get(COLLECTION_VERSION_HEADER)

      if (isNil(versionHeader) || !/^\d+$/.test(versionHeader)) {
        throw new Error(DICTIONARY.apiErrors.invalidCollectionVersion)
      }

      const version = Number(versionHeader)

      if (!Number.isSafeInteger(version)) {
        throw new Error(DICTIONARY.apiErrors.invalidCollectionVersion)
      }

      const body = (await response.json()) as Omit<
        ICollectionResponse,
        'version'
      >

      if (!isObject(body)) {
        throw new Error(DICTIONARY.apiErrors.invalidCollectionResponse)
      }

      return { ...body, version }
    },
  })

  if (isNil(collection)) {
    throw new Error(DICTIONARY.apiErrors.emptyCollectionResponse)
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
