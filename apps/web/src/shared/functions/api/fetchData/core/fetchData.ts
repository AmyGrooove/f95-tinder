import { ApiError } from '@shared/static/ApiError'
import { isArray } from '@shared/functions/checks/isArray'
import { isNil } from '@shared/functions/checks/isNil'
import { ENV } from '@shared/static/ENV'

import { readApiErrorResponse } from '../functions/readApiErrorResponse'
import type { IFetchDataProps } from '../types/IFetchDataProps'

const fetchData = async <TResponse>(props: IFetchDataProps) => {
  const { body, method = 'GET', path, query, signal } = props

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
  const apiUrl = ENV.API_URL?.replace(/\/+$/, '')

  if (isNil(apiUrl) || apiUrl === '') {
    throw new Error('API_URL is not configured')
  }

  if (!isNil(body)) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(
    `${apiUrl}${path.startsWith('/') ? path : `/${path}`}${
      queryString !== '' ? `?${queryString}` : ''
    }`,
    {
      body: isNil(body) ? undefined : JSON.stringify(body),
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
