import { useMutation } from '@tanstack/react-query'

import { fetchData } from '@shared/functions/api/fetchData'

const postLogout = () => {
  return fetchData<void>({
    credentials: 'include',
    method: 'POST',
    path: '/auth/logout',
  })
}

const usePostLogout = () => {
  return useMutation({ mutationFn: postLogout })
}

export { postLogout, usePostLogout }
