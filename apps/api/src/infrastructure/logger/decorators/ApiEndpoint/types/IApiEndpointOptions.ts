import type { ApiResponseOptions, TagObject } from "@nestjs/swagger"

type TApiEndpointTag = Pick<TagObject, "name" | "parent">

interface IApiEndpointOptions {
  operationId: string
  summary: string

  description: string
  tags?: (string | TApiEndpointTag)[]
  response: ApiResponseOptions & { status: number }
  errors?: ApiResponseOptions[]
  auth?: string
}

export type { IApiEndpointOptions, TApiEndpointTag }
