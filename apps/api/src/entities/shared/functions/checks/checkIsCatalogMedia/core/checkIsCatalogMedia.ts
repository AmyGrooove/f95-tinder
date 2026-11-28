import { CATALOG_MEDIA_TYPES } from "@entities/shared/schemas/EMediaType"
import type { MediaSrc } from "@entities/shared/schemas/mediaSrc.schema"

import { checkIsArrayWithoutNil } from "../../checkIsArrayWithoutNil"

const checkIsCatalogMedia = (value: MediaSrc[]) => {
  return (
    checkIsArrayWithoutNil(value) &&
    value.every(({ type }) => CATALOG_MEDIA_TYPES.includes(type))
  )
}

export { checkIsCatalogMedia }
