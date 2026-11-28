import { REGEX } from "@shared/static/REGEX"
import {
  Body,
  Controller,
  Cookies,
  Delete,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
} from "@nestjs/common"
import { ApiConsumes, ApiBody, ApiCookieAuth, ApiParam } from "@nestjs/swagger"
import { Types } from "mongoose"

import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"

import {
  UpdateUserItemBodyDto,
  CreateAttemptBodyDto,
  UpdateAttemptBodyDto,
  UserItemService,
} from "@endpoints/userItem/services/userItemService"
import { MongoObjectIdHandler } from "@infrastructure/database/services/mongoObjectIdHandler"
import { USER_ITEM_ERRORS } from "../static/USER_ITEM_ERRORS"

@ApiCookieAuth("accessCookie")
@Controller("item/:itemId/user")
class UserItemController {
  constructor(private readonly userItemService: UserItemService) {}

  @Patch()
  @HttpCode(204)
  @ApiParam({
    name: "itemId",
    type: String,
    description: SWAGGER_DICTIONARY.item.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiConsumes("application/json")
  @ApiBody({
    type: UpdateUserItemBodyDto,
    required: true,
    examples: {
      details: {
        summary: "Пример запроса",
        value: {
          status: "completed",
          rating: 8,
          isFavorite: true,
          note: "Пересмотреть позже",
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "UserItemController_update",
    tags: [SWAGGER_DICTIONARY.tags.userItemEntry],
    summary: SWAGGER_DICTIONARY.userItem.update,
    description: SWAGGER_DICTIONARY.userItem.partialUpdate,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.userItem.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: USER_ITEM_ERRORS.update,
  })
  @Header("Cache-Control", "no-store")
  async update(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Param("itemId", MongoObjectIdHandler) itemId: Types.ObjectId,
    @Body() body: UpdateUserItemBodyDto,
  ) {
    await this.userItemService.update(accessToken, { itemId, body })
  }

  @Delete()
  @HttpCode(204)
  @ApiParam({
    name: "itemId",
    type: String,
    description: SWAGGER_DICTIONARY.item.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiEndpoint({
    operationId: "UserItemController_remove",
    tags: [SWAGGER_DICTIONARY.tags.userItemEntry],
    summary: SWAGGER_DICTIONARY.userItem.remove,
    description: SWAGGER_DICTIONARY.userItem.removeDescription,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.userItem.removed,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: USER_ITEM_ERRORS.remove,
  })
  @Header("Cache-Control", "no-store")
  remove(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Param("itemId", MongoObjectIdHandler) itemId: Types.ObjectId,
  ) {
    return this.userItemService.remove(accessToken, itemId)
  }

  @Post("attempts")
  @HttpCode(204)
  @ApiParam({
    name: "itemId",
    type: String,
    description: SWAGGER_DICTIONARY.item.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiConsumes("application/json")
  @ApiBody({
    type: CreateAttemptBodyDto,
    examples: {
      completedViewing: {
        summary: "Пример запроса",
        value: {
          isCompleted: true,
          progress: 104,
          unit: "minute",
          startedAt: "2026-11-25T12:00:00Z",
          completedAt: "2026-11-26T12:00:00Z",
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "UserItemController_createAttempt",
    tags: [SWAGGER_DICTIONARY.tags.userItemAttempts],
    summary: SWAGGER_DICTIONARY.userItem.createAttempt,
    description: SWAGGER_DICTIONARY.userItem.createAttemptDescription,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.userItem.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: USER_ITEM_ERRORS.createAttempt,
  })
  @Header("Cache-Control", "no-store")
  async createAttempt(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Param("itemId", MongoObjectIdHandler) itemId: Types.ObjectId,
    @Body() body: CreateAttemptBodyDto,
  ) {
    await this.userItemService.createAttempt(accessToken, { itemId, body })
  }

  @Patch("attempts/:attemptId")
  @HttpCode(204)
  @ApiParam({
    name: "itemId",
    type: String,
    description: SWAGGER_DICTIONARY.item.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiParam({
    name: "attemptId",
    type: String,
    description: SWAGGER_DICTIONARY.userItem.attemptId,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiConsumes("application/json")
  @ApiBody({
    type: UpdateAttemptBodyDto,
    examples: {
      completedViewing: {
        summary: "Пример запроса",
        value: {
          isCompleted: true,
          progress: 104,
          unit: "minute",
          startedAt: "2026-11-25T12:00:00Z",
          completedAt: "2026-11-26T12:00:00Z",
        },
      },
    },
  })
  @ApiEndpoint({
    operationId: "UserItemController_updateAttempt",
    tags: [SWAGGER_DICTIONARY.tags.userItemAttempts],
    summary: SWAGGER_DICTIONARY.userItem.updateAttempt,
    description: SWAGGER_DICTIONARY.userItem.updateAttemptDescription,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.userItem.response,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: USER_ITEM_ERRORS.updateAttempt,
  })
  @Header("Cache-Control", "no-store")
  async updateAttempt(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Param("itemId", MongoObjectIdHandler) itemId: Types.ObjectId,
    @Param("attemptId", MongoObjectIdHandler) attemptId: Types.ObjectId,
    @Body() body: UpdateAttemptBodyDto,
  ) {
    await this.userItemService.updateAttempt(accessToken, {
      itemId,
      attemptId,
      body,
    })
  }
}

export { UserItemController }
