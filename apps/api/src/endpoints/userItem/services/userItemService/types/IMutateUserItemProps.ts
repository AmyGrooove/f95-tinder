import type { ClientSession, Types } from "mongoose"

import type { UserItem } from "@entities/userItem/schemas/userItem.schema"

type TEditableUserItem = Pick<
  UserItem,
  | "user"
  | "item"
  | "status"
  | "expiresAt"
  | "rating"
  | "isFavorite"
  | "note"
  | "attempts"
>

interface IMutateUserItemProps {
  itemId: Types.ObjectId
  mutate: (
    userItem: TEditableUserItem,
    session: ClientSession,
  ) => void | Promise<void>

  isCreateAllowed?: boolean
}

export type { IMutateUserItemProps, TEditableUserItem }
