import { useMutation } from '@tanstack/react-query'

import { fetchData } from '@shared/functions/api/fetchData'

import type { IConfirmPasswordResetBody } from '../types/IConfirmPasswordResetBody'

const patchPasswordReset = (body: IConfirmPasswordResetBody) => {
  return fetchData<void>({
    body,
    method: 'PATCH',
    path: '/auth/password/reset',
  })
}

const usePatchPasswordReset = () => {
  return useMutation({ mutationFn: patchPasswordReset })
}

export { patchPasswordReset, usePatchPasswordReset }
