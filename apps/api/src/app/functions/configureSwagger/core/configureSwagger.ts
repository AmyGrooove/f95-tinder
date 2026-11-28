import type { NestFastifyApplication } from "@nestjs/platform-fastify"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"

import { SWAGGER_DICTIONARY as ENDPOINT_SWAGGER_DICTIONARY } from "@endpoints/shared/static/SWAGGER_DICTIONARY"
import { InfrastructureConfigService } from "@infrastructure/config/services/configService"
import { SWAGGER_DICTIONARY } from "@shared/static/SWAGGER_DICTIONARY"

import { collectOperationTags } from "../functions/collectOperationTags"
import { groupSwaggerTags } from "../functions/groupSwaggerTags"
import { SWAGGER_TAG_GROUPS_CSS } from "../static/SWAGGER_TAG_GROUPS_CSS"

const configureSwagger = (app: NestFastifyApplication) => {
  const appConfiguration = app.get(InfrastructureConfigService).app
  const fastify = app.getHttpAdapter().getInstance()

  const swaggerConfig = new DocumentBuilder()
    .setOpenAPIVersion("3.2.1")
    .setTitle(appConfiguration.name)
    .setDescription(appConfiguration.description)
    .setVersion(appConfiguration.version)
    .addCookieAuth("__Host-accessToken", { type: "apiKey" }, "accessCookie")
    .addCookieAuth("__Host-refreshToken", { type: "apiKey" }, "refreshCookie")
    .build()
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig)
  collectOperationTags(swaggerDocument)

  const documentedTags = [
    ...Object.values(ENDPOINT_SWAGGER_DICTIONARY.tags),
    SWAGGER_DICTIONARY.health.tag,
  ]
  const orderedTagNames = [
    ...new Set(documentedTags.flatMap(({ parent, name }) => [parent, name])),
  ]
  const tagOrder = new Map<string, number>(
    orderedTagNames.map((name, index) => [name, index]),
  )
  swaggerDocument.tags?.sort(
    (first, second) =>
      (tagOrder.get(first.name) ?? tagOrder.size) -
      (tagOrder.get(second.name) ?? tagOrder.size),
  )

  SwaggerModule.setup("docs", app, swaggerDocument, {
    customCss: SWAGGER_TAG_GROUPS_CSS,
    swaggerOptions: {
      docExpansion: "list",
      defaultModelsExpandDepth: 0,
      plugins: [groupSwaggerTags],
    },
  })

  fastify.addHook("onSend", (request, reply, payload, done) => {
    const isSwaggerRoute =
      request.url === "/docs" ||
      request.url.startsWith("/docs/") ||
      request.url.startsWith("/docs?")

    if (isSwaggerRoute) {
      reply.removeHeader("content-security-policy")
    }

    done(null, payload)
  })
}

export { configureSwagger }
