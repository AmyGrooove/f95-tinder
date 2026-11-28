import { BadRequestException } from "@nestjs/common"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { UpdateCollectionReactionBodyDto } from "../dto/updateCollectionReaction.body"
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
} from "@nestjs/common"
import { ApiConsumes, ApiBody, ApiCookieAuth, ApiParam } from "@nestjs/swagger"
import { Types } from "mongoose"

import { isUndefined } from "@shared/functions/checks/isUndefined"

import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"
import { MongoObjectIdHandler } from "@infrastructure/database/services/mongoObjectIdHandler"
import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"

import { CollectionUserService } from "@endpoints/collection/services/collectionUserService"

@ApiCookieAuth("accessCookie")
@Controller("collections")
class CollectionUserController {
  constructor(private readonly collectionUserService: CollectionUserService) {}

  @Patch(":collectionId/user")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiParam({
    name: "collectionId",
    type: String,
    description: SWAGGER_DICTIONARY.collection.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiBody({
    type: UpdateCollectionReactionBodyDto,
    required: true,
    examples: {
      reaction: {
        summary: "Пример запроса",
        value: {
          isFavorite: true,
          isFollowed: true,
          rating: 8,
          isHidden: false,
        },
      },
    },
  })
  @ApiConsumes("application/json")
  @ApiEndpoint({
    operationId: "CollectionUserController_updateReaction",
    tags: [SWAGGER_DICTIONARY.tags.collectionReactions],
    summary: SWAGGER_DICTIONARY.collection.updateReaction,
    description: SWAGGER_DICTIONARY.collection.updateReactionDescription,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.collection.updateReactionResponse,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.bodyTooLarge,
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 404, description: SWAGGER_DICTIONARY.collection.notFound },
      { status: 409, description: DICTIONARY.collection.ownRatingForbidden },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  async updateReaction(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Param("collectionId", MongoObjectIdHandler) collectionId: Types.ObjectId,
    @Body() reaction: UpdateCollectionReactionBodyDto,
  ) {
    if (
      isUndefined(reaction?.isFavorite) &&
      isUndefined(reaction?.isFollowed) &&
      isUndefined(reaction?.rating) &&
      isUndefined(reaction?.isHidden)
    ) {
      throw new BadRequestException(SWAGGER_DICTIONARY.common.invalidRequest)
    }

    await this.collectionUserService.updateReaction(accessToken, {
      id: collectionId,
      reaction,
    })
  }

  @Delete(":collectionId/user")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiParam({
    name: "collectionId",
    type: String,
    description: SWAGGER_DICTIONARY.collection.id,
    schema: { type: "string", pattern: REGEX.MONGO_OBJECT_ID.source },
  })
  @ApiEndpoint({
    operationId: "CollectionUserController_resetReaction",
    tags: [SWAGGER_DICTIONARY.tags.collectionReactions],
    summary: SWAGGER_DICTIONARY.collection.resetReaction,
    description: SWAGGER_DICTIONARY.collection.resetReactionDescription,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.collection.resetReactionResponse,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: [
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 404, description: SWAGGER_DICTIONARY.collection.notFound },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  resetReaction(
    @Cookies("__Host-accessToken") accessToken: unknown,
    @Param("collectionId", MongoObjectIdHandler) collectionId: Types.ObjectId,
  ) {
    return this.collectionUserService.resetReaction(accessToken, collectionId)
  }
}

export { CollectionUserController }
