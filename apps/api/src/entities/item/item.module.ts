import { Module } from "@nestjs/common"
import { MongooseModule } from "@nestjs/mongoose"

import { Item, ItemSchema } from "./schemas/item.schema"
import { ItemRepository } from "@entities/item/services/itemRepository"
import { TagItemModule } from "@entities/tagItem/tagItem.module"

@Module({
  imports: [
    TagItemModule,
    MongooseModule.forFeature([{ name: Item.name, schema: ItemSchema }]),
  ],
  providers: [ItemRepository],
  exports: [ItemRepository],
})
class ItemModule {}

export { ItemModule }
