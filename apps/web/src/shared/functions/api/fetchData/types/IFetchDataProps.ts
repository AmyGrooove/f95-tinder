import type { TFetchDataQueryValue } from './TFetchDataQueryValue'

interface IFetchDataProps {
  path: string

  body?: unknown
  credentials?: RequestCredentials
  method?: 'DELETE' | 'GET' | 'PATCH' | 'POST' | 'PUT'
  query?: Record<string, TFetchDataQueryValue>
  signal?: AbortSignal
}

export type { IFetchDataProps }
