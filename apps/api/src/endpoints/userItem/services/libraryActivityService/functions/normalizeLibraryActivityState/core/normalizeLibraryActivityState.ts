import { isNil } from "@shared/functions/checks/isNil"

import type { ILibraryActivityState } from "../../../types/ILibraryActivityChange"

const normalizeLibraryActivityState = (state: ILibraryActivityState | null) => {
  return isNil(state)
    ? null
    : {
        status: state.status,
        rating: state.rating ?? null,
        isFavorite: state.isFavorite === true,
      }
}

export { normalizeLibraryActivityState }
