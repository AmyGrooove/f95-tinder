import { ELanguage } from "@entities/shared/schemas/ELanguage"
import { Injectable, NotFoundException } from "@nestjs/common"

import { resolveMediaUrl } from "@endpoints/shared/functions/resolveMediaUrl"
import { FactRepository } from "@entities/fact/services/factRepository"
import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { UserRepository } from "@entities/user/services/userRepository"
import { StorageService } from "@infrastructure/storage/services/storageService"
import { mapLanguageText } from "@endpoints/shared/functions/mapLanguageText"
import { isNil } from "@shared/functions/checks/isNil"

import type { FactResponseDto } from "../dto/fact.response"

@Injectable()
class FactService {
  constructor(
    private readonly factRepository: FactRepository,
    private readonly userRepository: UserRepository,
    private readonly storageService: StorageService,
  ) {}

  async getRandom(
    responseLanguage = ELanguage.RUSSIAN,
  ): Promise<FactResponseDto> {
    const fact = await this.factRepository.sampleOne()

    if (isNil(fact)) {
      throw new NotFoundException(DICTIONARY.fact.notFound)
    }

    const author = isNil(fact.author)
      ? null
      : await this.userRepository.read.findById(fact.author.toHexString(), {
          _id: 1,
          username: 1,
          displayName: 1,
          avatar: 1,
        })

    return {
      factId: fact._id.toHexString(),
      text: mapLanguageText(fact.text, responseLanguage) ?? "",
      author: isNil(author)
        ? null
        : {
            userId: author._id.toHexString(),
            username: author.username,
            displayName: author.displayName,
            avatarUrl:
              resolveMediaUrl(author.avatar, this.storageService) ?? null,
          },
    }
  }
}

export { FactService }
