import { randomInt } from "node:crypto"
import { Injectable } from "@nestjs/common"

import { resolveMediaUrl } from "@endpoints/shared/functions/resolveMediaUrl"
import { CollectionRepository } from "@entities/collection/services/collectionRepository"
import { FactRepository } from "@entities/fact/services/factRepository"
import { UserRepository } from "@entities/user/services/userRepository"
import { CacheService } from "@infrastructure/cache/services/cacheService"
import { StorageService } from "@infrastructure/storage/services/storageService"
import { isNil } from "@shared/functions/checks/isNil"

import { HOME_FEED_SCHEDULE } from "../../../static/HOME_FEED_SCHEDULE"
import type { HomeFeedResponseDto } from "../dto/homeFeed.response"
import { HOME_FEED_BLOCK_ORDER } from "../static/HOME_FEED_BLOCK_ORDER"
import { EHomeFeedBlockType } from "../types/EHomeFeedBlockType"
import type { IHomeFeedBlock } from "../types/IHomeFeedBlock"

const { FACT, COLLECTION } = EHomeFeedBlockType

@Injectable()
class HomeFeedService {
  private readonly dateFormatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: HOME_FEED_SCHEDULE.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  })

  constructor(
    private readonly cacheService: CacheService,
    private readonly factRepository: FactRepository,
    private readonly collectionRepository: CollectionRepository,
    private readonly userRepository: UserRepository,
    private readonly storageService: StorageService,
  ) {}

  async getFeed(): Promise<HomeFeedResponseDto> {
    const { date, blocks } = await this.getOrCreateDailySelection()
    const factIds = blocks
      .filter(({ type }) => type === FACT)
      .map(({ id }) => id)
    const facts =
      factIds.length > 0
        ? await this.factRepository.read.findMany(
            { _id: { $in: factIds } },
            { _id: 1, text: 1, author: 1 },
          )
        : []
    const factsById = new Map(
      facts.map((fact) => [fact._id.toHexString(), fact]),
    )
    const authorIds = new Set<string>()
    for (const { author } of facts) {
      if (!isNil(author)) {
        authorIds.add(author.toHexString())
      }
    }

    const users =
      authorIds.size > 0
        ? await this.userRepository.read.findMany(
            { _id: { $in: [...authorIds] } },
            { _id: 1, displayName: 1, avatar: 1 },
          )
        : []
    const usersById = new Map(
      users.map((user) => [user._id.toHexString(), user]),
    )

    const responseBlocks: HomeFeedResponseDto["blocks"] = []
    for (const { type, id } of blocks) {
      if (type === COLLECTION) {
        responseBlocks.push({ type, collectionId: id })
        continue
      }

      const fact = factsById.get(id)
      if (isNil(fact)) {
        continue
      }

      const authorId = fact.author?.toHexString()
      const user = isNil(authorId) ? undefined : usersById.get(authorId)
      responseBlocks.push({
        type,
        factId: id,
        text: { ru: fact.text.ru ?? null, en: fact.text.en ?? null },
        author: isNil(user)
          ? null
          : {
              userId: user._id.toHexString(),
              displayName: user.displayName,
              avatarUrl:
                resolveMediaUrl(user.avatar, this.storageService) ?? null,
            },
      })
    }

    return { dailyFeedDate: date, blocks: responseBlocks }
  }

  async getOrCreateDailySelection() {
    const date = this.getFeedDate()
    const key = `home:feed:v2:${date}`
    const existing = await this.cacheService.get<IHomeFeedBlock[]>(key)
    const blocks = isNil(existing)
      ? await this.cacheService.setIfAbsent(
          key,
          await this.selectBlocks(),
          HOME_FEED_SCHEDULE.ttl,
        )
      : existing

    return { date, blocks }
  }

  private getFeedDate() {
    const { year, month, day, hour } = Object.fromEntries(
      this.dateFormatter.formatToParts(new Date()).map((part) => {
        const { type, value } = part

        return [type, value]
      }),
    )
    const date = `${year}-${month}-${day}`

    if (Number(hour) >= HOME_FEED_SCHEDULE.hour) {
      return date
    }

    const previousDate = new Date(`${date}T00:00:00.000Z`)
    previousDate.setUTCDate(previousDate.getUTCDate() - 1)

    return previousDate.toISOString().slice(0, 10)
  }

  private async selectBlocks(): Promise<IHomeFeedBlock[]> {
    const [facts, collections] = await Promise.all([
      this.factRepository.sampleIds(
        HOME_FEED_BLOCK_ORDER.filter((type) => type === FACT).length,
      ),
      this.collectionRepository.sampleAvailableSiteCollectionIds(
        HOME_FEED_BLOCK_ORDER.filter((type) => type === COLLECTION).length,
      ),
    ])
    const pools = {
      [FACT]: [
        ...new Set(
          facts.map((fact) => {
            const { _id } = fact

            return _id.toHexString()
          }),
        ),
      ],
      [COLLECTION]: [
        ...new Set(
          collections.map((collection) => {
            const { _id } = collection

            return _id.toHexString()
          }),
        ),
      ],
    }

    const blocks: IHomeFeedBlock[] = []
    for (const type of HOME_FEED_BLOCK_ORDER) {
      const candidates = pools[type]
      if (candidates.length > 0) {
        const [id] = candidates.splice(randomInt(candidates.length), 1)
        blocks.push({ type, id })
      }
    }

    return blocks
  }
}

export { HomeFeedService }
