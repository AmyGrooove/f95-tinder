import type { Types } from "mongoose"

import { isNil } from "@shared/functions/checks/isNil"

const checkIsSiteCollection = (author?: Types.ObjectId | null) => isNil(author)

export { checkIsSiteCollection }
