import { describe, expect, it } from "@jest/globals"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"

import type { User } from "@entities/user/schemas/user.schema"
import type { UserSession } from "@entities/userSession/schemas/userSession.schema"
import type { UserSettings } from "@entities/userSettings/schemas/userSettings.schema"
import { getTestApplication } from "@app/__tests__/setup/setupIntegration"

import { createAccount } from "@endpoints/account/__tests__/functions/createAccount"

describe("AccountController", () => {
  it("публикует контракт изменения и чтения языка в OpenAPI", () => {
    const { app } = getTestApplication()
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    )
    const patch = document.paths["/account/settings"]?.patch

    expect(patch?.security).toContainEqual({ accessCookie: [] })
    expect(Object.keys(patch?.responses ?? {})).toEqual(
      expect.arrayContaining(["204", "400", "401", "403", "413", "415", "429"]),
    )
    expect(patch?.requestBody).toMatchObject({
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/AccountSettingsBodyDto" },
        },
      },
    })
    expect(document.components?.schemas?.AccountSettingsBodyDto).toMatchObject({
      required: ["language"],
      properties: { language: { enum: ["ru", "en"] } },
    })
    expect(document.components?.schemas?.WhoamiUserResponseDto).toMatchObject({
      required: expect.arrayContaining(["language"]),
      properties: { language: { enum: ["ru", "en"] } },
    })
  })

  it("отклоняет whoami с действующим refresh cookie без access cookie", async () => {
    const account = await createAccount()
    const cookie = account.headers.cookie
      .split("; ")
      .find((part) => part.startsWith("__Host-refreshToken="))
    const response = await getTestApplication().app.inject({
      method: "GET",
      url: "/account/whoami",
      headers: { origin: account.headers.origin, cookie },
    })
    expect(response.statusCode).toBe(401)
    expect(response.cookies).toEqual([])
  })

  it.each(["anonymous", "password"] as const)(
    "возвращает пользователя без email и действующую сессию через whoami для аккаунта %s",
    async (kind) => {
      const { app } = getTestApplication()
      const { user, session, headers } = await createAccount(kind)
      const response = await app.inject({
        method: "GET",
        url: "/account/whoami",
        headers,
      })

      expect(response.statusCode).toBe(200)
      expect(response.headers["cache-control"]).toBe("no-store")
      expect(response.json()).toEqual({
        user: {
          userId: user._id.toHexString(),
          username: user.username,
          displayName: user.displayName,
          avatarUrl: null,
          role: user.role,
          language: "ru",
        },
        session: {
          sessionId: session._id.toHexString(),
          country: session.country,
          expiresAt: session.expiresAt.toISOString(),
        },
      })
    },
  )

  it("сохраняет язык в настройках текущего пользователя и возвращает его через whoami", async () => {
    const { app, connection } = getTestApplication()
    const { user, headers } = await createAccount()
    const settings = connection.collection<UserSettings>("UserSettings")
    const filter = { user: user._id }

    expect(await settings.findOne(filter)).toBeNull()

    for (const language of ["en", "en", "ru"]) {
      const response = await app.inject({
        method: "PATCH",
        url: "/account/settings",
        headers,
        payload: { language },
      })

      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(response.headers["cache-control"]).toBe("no-store")
      expect(response.cookies).toEqual([])
      expect(await settings.find(filter).toArray()).toEqual([
        expect.objectContaining({ locale: language }),
      ])

      const whoami = await app.inject({
        method: "GET",
        url: "/account/whoami",
        headers,
      })

      expect(whoami.statusCode).toBe(200)
      expect(whoami.json()).toMatchObject({ user: { language } })
    }
  })

  it.each([
    undefined,
    "null",
    "{}",
    '{"language":"de"}',
    '{"language":null}',
    '{"language":"en","role":"admin"}',
  ])("возвращает 400 для недопустимого тела настроек %s", async (payload) => {
    const { app, connection } = getTestApplication()
    const { user, headers } = await createAccount()

    const response = await app.inject({
      method: "PATCH",
      url: "/account/settings",
      headers:
        payload === undefined
          ? headers
          : { ...headers, "content-type": "application/json" },
      payload,
    })

    expect(response.statusCode).toBe(400)
    expect(
      await connection
        .collection<UserSettings>("UserSettings")
        .findOne({ user: user._id }),
    ).toBeNull()
  })

  it.each(["missing-cookie", "expired-session", "untrusted-origin"])(
    "отклоняет изменение настроек без доступа: %s",
    async (scenario) => {
      const { app, connection } = getTestApplication()
      const { user, session, headers } = await createAccount()

      if (scenario === "expired-session") {
        await connection
          .collection<UserSession>("UserSession")
          .updateOne(
            { _id: session._id },
            { $set: { expiresAt: new Date(Date.now() - 1000) } },
          )
      }

      const response = await app.inject({
        method: "PATCH",
        url: "/account/settings",
        headers: {
          origin:
            scenario === "untrusted-origin"
              ? "https://untrusted.example"
              : headers.origin,
          ...(scenario === "missing-cookie" ? {} : { cookie: headers.cookie }),
        },
        payload: { language: "en" },
      })

      expect(response.statusCode).toBe(
        scenario === "untrusted-origin" ? 403 : 401,
      )
      expect(
        await connection
          .collection<UserSettings>("UserSettings")
          .findOne({ user: user._id }),
      ).toBeNull()
    },
  )

  it("отклоняет отправку языка в виде формы", async () => {
    const { app, connection } = getTestApplication()
    const { user, headers } = await createAccount()

    const response = await app.inject({
      method: "PATCH",
      url: "/account/settings",
      headers: {
        ...headers,
        "content-type": "application/x-www-form-urlencoded",
      },
      payload: "language=en",
    })

    expect(response.statusCode).toBe(415)
    expect(
      await connection
        .collection<UserSettings>("UserSettings")
        .findOne({ user: user._id }),
    ).toBeNull()
  })

  it.each(["/account/whoami"])(
    "возвращает 401 без cookies для %s",
    async (url) => {
      const response = await getTestApplication().app.inject({
        method: "GET",
        url,
      })

      expect(response.statusCode).toBe(401)
      expect(response.json()).toMatchObject({
        error: { code: "UNAUTHORIZED", requestId: expect.any(String) },
      })
    },
  )

  it.each(["/account/whoami"])(
    "отклоняет поддельный токен для %s",
    async (url) => {
      const response = await getTestApplication().app.inject({
        method: "GET",
        url,
        headers: { cookie: "__Host-accessToken=invalid-token" },
      })

      expect(response.statusCode).toBe(401)
    },
  )

  it.each(["/account/whoami"])(
    "отклоняет истёкшую сессию для %s",
    async (url) => {
      const { app, connection } = getTestApplication()
      const { session, headers } = await createAccount()
      await connection
        .collection<UserSession>("UserSession")
        .updateOne(
          { _id: session._id },
          { $set: { expiresAt: new Date(Date.now() - 1000) } },
        )

      const response = await app.inject({ method: "GET", url, headers })

      expect(response.statusCode).toBe(401)
    },
  )

  it("обновляет отображаемое имя в MongoDB, удаляя пробелы по краям", async () => {
    const { app, connection } = getTestApplication()
    const { user, headers } = await createAccount()
    const response = await app.inject({
      method: "PATCH",
      url: "/account/displayName",
      headers,
      payload: { displayName: "  Новое имя  " },
    })

    expect(response.statusCode).toBe(204)
    expect(response.body).toBe("")
    expect(response.headers["cache-control"]).toBe("no-store")
    expect(
      await connection.collection<User>("User").findOne({ _id: user._id }),
    ).toMatchObject({ displayName: "Новое имя" })
  })

  it("обновляет имя пользователя в MongoDB, удаляя пробелы и приводя к нижнему регистру", async () => {
    const { app, connection } = getTestApplication()
    const { user, headers } = await createAccount()
    const response = await app.inject({
      method: "PATCH",
      url: "/account/username",
      headers,
      payload: { username: "  NewUsername123  " },
    })

    expect(response.statusCode).toBe(204)
    expect(response.body).toBe("")
    expect(response.headers["cache-control"]).toBe("no-store")
    expect(
      await connection.collection<User>("User").findOne({ _id: user._id }),
    ).toMatchObject({ username: "newusername123" })
  })

  it.each([
    { field: "username", value: "a".repeat(32) },
    { field: "username", value: `  ${"A".repeat(32)}  ` },
    { field: "displayName", value: "Я".repeat(40) },
    { field: "displayName", value: `  ${"Я".repeat(40)}  ` },
    { field: "displayName", value: "😀".repeat(40) },
  ])(
    "сохраняет $field на границе длины после нормализации: $value",
    async ({ field, value }) => {
      const { app, connection } = getTestApplication()
      const { user, headers } = await createAccount()
      const response = await app.inject({
        method: "PATCH",
        url: `/account/${field}`,
        headers,
        payload: { [field]: value },
      })

      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(
        await connection.collection<User>("User").findOne({ _id: user._id }),
      ).toMatchObject({
        [field]:
          field === "username" ? value.trim().toLowerCase() : value.trim(),
      })
    },
  )

  it("возвращает 409 при занятом имени и сохраняет прежнее имя", async () => {
    const { app, connection } = getTestApplication()
    const first = await createAccount()
    const second = await createAccount()
    const response = await app.inject({
      method: "PATCH",
      url: "/account/username",
      headers: first.headers,
      payload: { username: second.user.username },
    })

    expect(response.statusCode).toBe(409)
    expect(
      await connection
        .collection<User>("User")
        .findOne({ _id: first.user._id }),
    ).toMatchObject({ username: first.user.username })
  })

  it.each([
    { url: "/account/displayName", payload: { displayName: "   " } },
    { url: "/account/username", payload: { username: "bad name!" } },
    { url: "/account/username", payload: { username: "a".repeat(33) } },
    { url: "/account/displayName", payload: { displayName: "Я".repeat(41) } },
    { url: "/account/displayName", payload: { displayName: "😀".repeat(41) } },
    {
      url: "/account/displayName",
      payload: { displayName: "Имя", role: "admin" },
    },
  ])("возвращает 400 для некорректного тела $url", async ({ url, payload }) => {
    const { app, connection } = getTestApplication()
    const { user, headers } = await createAccount()
    const response = await app.inject({
      method: "PATCH",
      url,
      headers,
      payload,
    })

    expect(response.statusCode).toBe(400)
    expect(
      await connection.collection<User>("User").findOne({ _id: user._id }),
    ).toMatchObject({
      username: user.username,
      displayName: user.displayName,
      role: user.role,
    })
  })

  it.each([
    { url: "/account/displayName", payload: { displayName: "Имя" } },
    { url: "/account/username", payload: { username: "username123" } },
  ])("возвращает 401 без авторизации для $url", async ({ url, payload }) => {
    const response = await getTestApplication().app.inject({
      method: "PATCH",
      url,
      headers: { origin: "http://localhost" },
      payload,
    })

    expect(response.statusCode).toBe(401)
  })

  it("отклоняет изменение профиля с постороннего Origin без изменения MongoDB", async () => {
    const { app, connection } = getTestApplication()
    const { user, headers } = await createAccount()
    const response = await app.inject({
      method: "PATCH",
      url: "/account/displayName",
      headers: { ...headers, origin: "https://untrusted.example" },
      payload: { displayName: "Чужое имя" },
    })

    expect(response.statusCode).toBe(403)
    expect(
      await connection.collection<User>("User").findOne({ _id: user._id }),
    ).toMatchObject({ displayName: user.displayName })
  })
})
