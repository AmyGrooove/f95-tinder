import type { Types } from "mongoose"

import type { UpdateUserItemBodyDto } from "../dto/updateUserItem.body"

interface IUpdateUserItemProps {
  itemId: Types.ObjectId
  body: UpdateUserItemBodyDto
}

export type { IUpdateUserItemProps }
