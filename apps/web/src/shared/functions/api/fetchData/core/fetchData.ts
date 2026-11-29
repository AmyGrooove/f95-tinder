import { ApiError } from '@shared/static/ApiError'
import { isArray } from '@shared/functions/checks/isArray'
import { isEmptyString } from '@shared/functions/checks/isEmptyString'
import { isNil } from '@shared/functions/checks/isNil'
import { ENV } from '@shared/static/ENV'

import { readApiErrorResponse } from '../functions/readApiErrorResponse'
import type { IFetchDataProps } from '../types/IFetchDataProps'

const fetchData = async <TResponse>(props: IFetchDataProps) => {
  const { body, credentials, method = 'GET', path, query, signal } = props

  const searchParameters = new URLSearchParams()

  Object.entries(query ?? {}).forEach((entry) => {
    const [key, value] = entry

    if (isNil(value)) {
      return
    }

    searchParameters.set(key, isArray(value) ? value.join(',') : String(value))
  })

  const queryString = searchParameters.toString()
  const headers = new Headers()
  const apiUrlKey =
    typeof window === 'undefined' ? 'API_URL' : 'NEXT_PUBLIC_API_URL'
  const apiUrl = ENV[apiUrlKey]?.replace(/\/+$/, '')

  if (isNil(apiUrl) || isEmptyString(apiUrl)) {
    throw new Error(`${apiUrlKey} is not configured`)
  }

  if (!isNil(body)) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(
    `${apiUrl}${path.startsWith('/') ? path : `/${path}`}${
      isEmptyString(queryString) ? '' : `?${queryString}`
    }`,
    {
      body: isNil(body) ? undefined : JSON.stringify(body),
      credentials,
      headers,
      method,
      signal,
    },
  )

  if (!response.ok) {
    const errorResponse = await readApiErrorResponse(response)

    throw new ApiError({
      ...errorResponse,
      status: response.status,
    })
  }

  if (response.status === 204) {
    return undefined
  }

  return response.json() as Promise<TResponse>
}

export { fetchData }
