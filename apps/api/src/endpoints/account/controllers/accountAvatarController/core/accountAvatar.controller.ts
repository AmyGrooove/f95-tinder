import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Header,
  HttpCode,
  Put,
  Req,
  UseGuards,
} from "@nestjs/common"
import { ApiBody, ApiConsumes, ApiCookieAuth } from "@nestjs/swagger"

import {
  AccountAvatarResponseDto,
  AccountAvatarService,
} from "@endpoints/account/services/accountAvatarService"
import { SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { SWAGGER_REQUEST_ERRORS } from "@endpoints/shared/static/SWAGGER_REQUEST_ERRORS"
import {
  ApiEndpoint,
  SWAGGER_RESPONSE_HEADERS,
} from "@infrastructure/logger/decorators/ApiEndpoint"
import { ImageUpload } from "@infrastructure/storage/decorators/ImageUpload"
import { UploadedImage } from "@infrastructure/storage/decorators/UploadedImage"
import type { IStorageUploadResult } from "@infrastructure/storage/services/storageService"

import { AccountAvatarGuard } from "../guards/accountAvatar.guard"
import type { IAccountAvatarRequest } from "../types/IAccountAvatarRequest"

@ApiCookieAuth("accessCookie")
@UseGuards(AccountAvatarGuard)
@Controller("account/avatar")
class AccountAvatarController {
  constructor(private readonly avatarService: AccountAvatarService) {}

  @Put()
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ImageUpload("avatar", {
    path: "avatars",
    resizeWidth: 512,
    resizeHeight: 512,
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    required: true,
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["avatar"],
      properties: { avatar: { type: "string", format: "binary" } },
    },
    examples: {
      avatar: {
        summary: "Пример запроса",
        value: { avatar: "avatar.webp" },
      },
    },
  })
  @ApiEndpoint({
    operationId: "AccountAvatarController_replace",
    tags: [SWAGGER_DICTIONARY.tags.settingsProfile],
    summary: SWAGGER_DICTIONARY.account.avatar.replace,
    description: SWAGGER_DICTIONARY.account.avatar.replaceDescription,
    response: {
      status: 200,
      description: SWAGGER_DICTIONARY.account.avatar.replaced,
      type: AccountAvatarResponseDto,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
      examples: {
        replaced: {
          summary: "Пример ответа",
          value: { avatarUrl: "https://cdn.example.com/avatars/example.webp" },
        },
      },
    },
    errors: [
      SWAGGER_REQUEST_ERRORS.unsupportedMediaType,
      { status: 400, description: SWAGGER_DICTIONARY.common.invalidRequest },
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 413, description: SWAGGER_DICTIONARY.account.avatar.tooLarge },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
      {
        status: 503,
        description: SWAGGER_DICTIONARY.account.avatar.storageUnavailable,
      },
    ],
  })
  replace(
    @Req() request: IAccountAvatarRequest,
    @UploadedImage("avatar") avatar: IStorageUploadResult,
    @Body() fields: Record<string, unknown>,
  ) {
    if (Object.keys(fields).length > 0) {
      throw new BadRequestException(SWAGGER_DICTIONARY.common.invalidRequest)
    }

    return this.avatarService.replace(request.avatarOwnerId, avatar)
  }

  @Delete()
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiEndpoint({
    operationId: "AccountAvatarController_remove",
    tags: [SWAGGER_DICTIONARY.tags.settingsProfile],
    summary: SWAGGER_DICTIONARY.account.avatar.remove,
    description: SWAGGER_DICTIONARY.account.avatar.removeDescription,
    response: {
      status: 204,
      description: SWAGGER_DICTIONARY.account.avatar.removed,
      headers: SWAGGER_RESPONSE_HEADERS.noStore,
    },
    errors: [
      { status: 401, description: SWAGGER_DICTIONARY.common.unauthorized },
      { status: 403, description: SWAGGER_DICTIONARY.common.csrfFailed },
      { status: 429, description: SWAGGER_DICTIONARY.common.rateLimitExceeded },
    ],
  })
  async remove(@Req() request: IAccountAvatarRequest) {
    await this.avatarService.remove(request.avatarOwnerId)
  }
}

export { AccountAvatarController }
