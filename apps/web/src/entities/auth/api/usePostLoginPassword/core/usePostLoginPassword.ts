import { useMutation } from '@tanstack/react-query'

import { fetchData } from '@shared/functions/api/fetchData'

import type { ILoginPasswordBody } from '../types/ILoginPasswordBody'

const postLoginPassword = (body: ILoginPasswordBody) => {
  return fetchData<void>({
    body,
    credentials: 'include',
    method: 'POST',
    path: '/auth/login/password',
  })
}

const usePostLoginPassword = () => {
  return useMutation({ mutationFn: postLoginPassword, gcTime: 0 })
}

export { postLoginPassword, usePostLoginPassword }
