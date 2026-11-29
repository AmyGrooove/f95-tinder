import { useMutation } from '@tanstack/react-query'

import { fetchData } from '@shared/functions/api/fetchData'

import type { ILoginCodeBody } from '../types/ILoginCodeBody'

const postLoginCode = (body: ILoginCodeBody) => {
  return fetchData<void>({
    body,
    credentials: 'include',
    method: 'POST',
    path: '/auth/login/code',
  })
}

const usePostLoginCode = () => {
  return useMutation({ mutationFn: postLoginCode, gcTime: 0 })
}

export { postLoginCode, usePostLoginCode }
