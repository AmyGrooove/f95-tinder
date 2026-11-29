import { useMutation } from '@tanstack/react-query'

import { fetchData } from '@shared/functions/api/fetchData'
import { isNil } from '@shared/functions/checks/isNil'

import type { IRegisterResponse } from '../types/IRegisterResponse'

const postRegister = async () => {
  const registration = await fetchData<IRegisterResponse>({
    credentials: 'include',
    method: 'POST',
    path: '/auth/register',
  })

  if (isNil(registration)) {
    throw new Error('Registration response is empty')
  }

  return registration
}

const usePostRegister = () => {
  return useMutation({ mutationFn: postRegister, gcTime: 0 })
}

export { postRegister, usePostRegister }
