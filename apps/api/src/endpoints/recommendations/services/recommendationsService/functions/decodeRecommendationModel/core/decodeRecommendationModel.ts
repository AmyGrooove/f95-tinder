import { Types } from "mongoose"

import { DICTIONARY } from "@entities/shared/static/DICTIONARY"
import { isRecord } from "@shared/functions/checks/isRecord"
import { isArray } from "@shared/functions/checks/isArray"
import { isDate } from "@shared/functions/checks/isDate"
import { isFiniteNumber } from "@shared/functions/checks/isFiniteNumber"
import { isInt } from "@shared/functions/checks/isInt"
import { isString } from "@shared/functions/checks/isString"

import { InvalidRecommendationModelError } from "../../../static/errors/InvalidRecommendationModelError"
import { MAX_ALS_FACTORS } from "../../../static/MAX_ALS_FACTORS"
import type { IRecommendationModel } from "../../../types/IRecommendationModel"

import { calculateGram } from "../functions/calculateGram"
import { readFloat32Array } from "../functions/readFloat32Array"
import { readInt32Array } from "../functions/readInt32Array"

const decodeRecommendationModel = (
  document: Record<string, unknown>,
): IRecommendationModel => {
  const { _id, createdAt, formatVersion, itemIds, itemCF, als, popularity } =
    document

  if (formatVersion !== 1) {
    throw new InvalidRecommendationModelError(
      DICTIONARY.recommendation.unsupportedModelVersion,
    )
  }

  if (
    !(_id instanceof Types.ObjectId) ||
    !isDate(createdAt) ||
    !isArray(itemIds) ||
    itemIds.length === 0 ||
    !itemIds.every(isString) ||
    itemIds.some((id) => id.length === 0) ||
    new Set(itemIds).size !== itemIds.length
  ) {
    throw new InvalidRecommendationModelError(
      DICTIONARY.recommendation.invalidModelMetadata,
    )
  }

  if (!isRecord(itemCF) || !isRecord(als)) {
    throw new InvalidRecommendationModelError(
      DICTIONARY.recommendation.missingModelData,
    )
  }

  const itemCount = itemIds.length
  const { offsets, indices, weights } = itemCF
  const { factors, alpha, regularization, itemFactors } = als
  const intSize = Int32Array.BYTES_PER_ELEMENT
  const floatSize = Float32Array.BYTES_PER_ELEMENT

  if (
    !Buffer.isBuffer(offsets) ||
    offsets.length !== (itemCount + 1) * intSize ||
    !Buffer.isBuffer(indices) ||
    indices.length % intSize !== 0 ||
    !Buffer.isBuffer(weights) ||
    weights.length !== (indices.length / intSize) * floatSize
  ) {
    throw new InvalidRecommendationModelError(
      DICTIONARY.recommendation.invalidItemCfArraySizes,
    )
  }

  if (
    !isInt(factors) ||
    factors <= 0 ||
    factors > MAX_ALS_FACTORS ||
    !isFiniteNumber(alpha) ||
    alpha <= 0 ||
    !isFiniteNumber(regularization) ||
    regularization < 0 ||
    !Buffer.isBuffer(itemFactors) ||
    itemFactors.length !== itemCount * factors * floatSize
  ) {
    throw new InvalidRecommendationModelError(
      DICTIONARY.recommendation.invalidAlsData,
    )
  }

  if (
    !Buffer.isBuffer(popularity) ||
    popularity.length !== itemCount * floatSize
  ) {
    throw new InvalidRecommendationModelError(
      DICTIONARY.recommendation.invalidPopularityArraySize,
    )
  }

  const cfOffsets = readInt32Array(offsets)
  const cfIndices = readInt32Array(indices)
  if (
    cfOffsets[0] !== 0 ||
    cfOffsets[itemCount] !== cfIndices.length ||
    cfOffsets.some(
      (offset, index) => index > 0 && offset < cfOffsets[index - 1],
    ) ||
    cfIndices.some((index) => index < 0 || index >= itemCount)
  ) {
    throw new InvalidRecommendationModelError(
      DICTIONARY.recommendation.invalidItemCfNeighbors,
    )
  }

  const cfWeights = readFloat32Array(weights)
  const alsItemFactors = readFloat32Array(itemFactors)
  const itemPopularity = readFloat32Array(popularity)
  if (
    cfWeights.some((weight) => !isFiniteNumber(weight) || weight < 0) ||
    alsItemFactors.some((factor) => !isFiniteNumber(factor)) ||
    itemPopularity.some((count) => !isInt(count) || count < 0)
  ) {
    throw new InvalidRecommendationModelError(
      DICTIONARY.recommendation.invalidModelNumbers,
    )
  }

  return {
    id: _id.toHexString(),
    createdAt,
    itemIds,
    itemCF: { offsets: cfOffsets, indices: cfIndices, weights: cfWeights },
    als: {
      factors,
      alpha,
      regularization,
      itemFactors: alsItemFactors,
      gram: calculateGram(alsItemFactors, factors),
    },
    popularity: itemPopularity,
  }
}

export { decodeRecommendationModel }
