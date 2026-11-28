import { BadRequestException, Injectable } from "@nestjs/common"
import type { CanActivate, ExecutionContext } from "@nestjs/common"
import { Types } from "mongoose"
import type { FastifyRequest } from "fastify"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { REGEX } from "@shared/static/REGEX"
import { CollectionService } from "@endpoints/collection/services/collectionService"

@Injectable()
class CollectionPosterGuard implements CanActivate {
  constructor(private readonly collectionService: CollectionService) {}

  async canActivate(context: ExecutionContext) {
    const request = context
      .switchToHttp()
      .getRequest<FastifyRequest<{ Params: { collectionId: string } }>>()
    if (
      !REGEX.MONGO_OBJECT_ID.test(request.params.collectionId) ||
      !request.isMultipart()
    ) {
      throw new BadRequestException(DICTIONARY.collection.invalidPosterRequest)
    }
    const accessToken = /(?:^|;\s*)__Host-accessToken=([^;]*)/.exec(
      request.headers.cookie ?? "",
    )?.[1]
    await this.collectionService.getOwnedCollection(
      accessToken,
      new Types.ObjectId(request.params.collectionId),
    )
    return true
  }
}

export { CollectionPosterGuard }
