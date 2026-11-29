import { useMutation, useQueryClient } from '@tanstack/react-query'

import { resetSessionQueries } from '@entities/auth/functions/resetSessionQueries'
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
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: postRegister,
    gcTime: 0,
    onSuccess: () => resetSessionQueries(queryClient),
  })
}

export { postRegister, usePostRegister }
