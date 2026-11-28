import { describe, expect, it, jest } from "@jest/globals"
import { getQueueToken } from "@nestjs/bullmq"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"
import type { Queue } from "bullmq"

import { getTestApplication } from "@app/__tests__/setup/setupIntegration"
import { createAccount } from "@endpoints/account/__tests__/functions/createAccount"
import { EUserRole } from "@entities/user/schemas/EUserRole"
import type { User } from "@entities/user/schemas/user.schema"
import type { UserSession } from "@entities/userSession/schemas/userSession.schema"
import { defineJob } from "@infrastructure/jobs/functions/defineJob"
import { JobService } from "@infrastructure/jobs/services/jobService"
import { JOBS_QUEUE_NAME } from "@infrastructure/jobs/static/JOBS_QUEUE_NAME"
import { MailService } from "@infrastructure/mail/services/mailService"
import { SEND_MAIL_JOB } from "@infrastructure/mail/static/SEND_MAIL_JOB"

describe("JobStatusController", () => {
  const readJob = (id: string, headers?: { cookie: string }) => {
    return getTestApplication().app.inject({
      method: "GET",
      url: `/jobs/${encodeURIComponent(id)}`,
      headers,
    })
  }

  const promoteToAdmin = async (
    account: Awaited<ReturnType<typeof createAccount>>,
  ) => {
    await getTestApplication()
      .connection.collection<User>("User")
      .updateOne({ _id: account.user._id }, { $set: { role: EUserRole.ADMIN } })
  }

  const useQueuedMail = () => {
    const { app } = getTestApplication()
    const mail = new MailService(app.get(JobService))
    const send = jest.spyOn(app.get(MailService), "send")
    send.mockImplementation((options, ownerUserId) => {
      return mail.send(options, ownerUserId)
    })
  }

  it.each(["emailChange", "credentialSetup"] as const)(
    "возвращает Job-Id в %s и разрешает чтение статуса владельцу письма",
    async (route) => {
      const { app } = getTestApplication()
      const isEmailChange = route === "emailChange"
      const owner = await createAccount(
        isEmailChange ? "password" : "anonymous",
      )
      const other = await createAccount()
      useQueuedMail()

      const email = "recipient@example.test"
      const response = await app.inject({
        method: "POST",
        url: `/account/${route}`,
        payload: isEmailChange
          ? { email, currentPassword: owner.password }
          : { email, password: owner.password, accessCode: owner.accessCode },
        headers: owner.headers,
      })
      const jobId = String(response.headers["job-id"] ?? "")
      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(response.headers["access-control-expose-headers"]).toBe("Job-Id")
      expect(jobId).toMatch(/^\d+$/)

      const status = await readJob(jobId, owner.headers)
      expect(status.statusCode).toBe(200)
      expect(status.headers["cache-control"]).toBe("no-store")
      expect(status.json()).toEqual({
        jobId,
        state: "queued",
        progress: 0,
        attempt: 0,
        createdAt: expect.any(String),
      })
      expect((await readJob(jobId, other.headers)).statusCode).toBe(404)
    },
  )

  it("скрывает чужие, старые, очищенные и непочтовые задачи, учитывая текущую роль", async () => {
    const { app } = getTestApplication()
    const user = await createAccount()
    const admin = await createAccount()
    await promoteToAdmin(admin)

    const jobs = app.get(JobService)
    const queuedOptions = { delay: 60_000 }
    const mail = {
      to: "recipient@example.test",
      subject: "Код",
      text: "123456",
    }
    const oldMail = defineJob<typeof mail>(SEND_MAIL_JOB.name)
    const legacyId = await jobs.add(oldMail, mail, queuedOptions)
    const foreignId = await jobs.add(SEND_MAIL_JOB, mail, {
      ...queuedOptions,
      ownerUserId: admin.user._id.toHexString(),
    })
    const otherId = await jobs.add(defineJob("status.example"), null, {
      ownerUserId: user.user._id.toHexString(),
    })
    const removedId = await jobs.add(SEND_MAIL_JOB, mail, {
      ...queuedOptions,
      ownerUserId: user.user._id.toHexString(),
    })
    const queue = app.get<Queue>(getQueueToken(JOBS_QUEUE_NAME))
    expect(await queue.remove(removedId)).toBe(1)

    for (const id of [
      legacyId,
      foreignId,
      otherId,
      removedId,
      "missing",
      "wait",
    ]) {
      const response = await readJob(id, user.headers)
      expect(response.statusCode).toBe(404)
      expect(response.json()).toMatchObject({
        error: { code: "NOT_FOUND", message: "Задача не найдена" },
      })
    }

    for (const id of [legacyId, foreignId, otherId]) {
      const response = await readJob(id, admin.headers)
      expect(response.statusCode).toBe(200)
      expect(response.json()).toMatchObject({ jobId: id, state: "queued" })
    }

    expect((await readJob(removedId, admin.headers)).statusCode).toBe(404)
  })

  it("возвращает 401 для отсутствующих, недействительных и завершённых сессий", async () => {
    const { connection } = getTestApplication()
    const account = await createAccount()
    await connection.collection<UserSession>("UserSession").deleteOne({
      _id: account.session._id,
    })

    for (const headers of [
      undefined,
      { cookie: "__Host-accessToken=invalid" },
      account.headers,
    ]) {
      expect((await readJob("missing", headers)).statusCode).toBe(401)
    }
  })

  it("возвращает безопасный код и даты завершившейся ошибки", async () => {
    const { app } = getTestApplication()
    const owner = await createAccount()
    const jobId = "42"
    const job = {
      id: jobId,
      name: SEND_MAIL_JOB.name,
      state: "failed",
      progress: 50,
      attempt: 4,
      createdAt: new Date("2026-11-29T09:00:00.000Z"),
      startedAt: new Date("2026-11-29T09:00:36.000Z"),
      finishedAt: new Date("2026-11-29T09:00:37.000Z"),
      ownerUserId: owner.user._id.toHexString(),
      status: "Внутренний статус воркера",
      failedReason: "Ошибка почтового провайдера для recipient@example.test",
    } as const
    jest.spyOn(app.get(JobService), "get").mockResolvedValue(job)

    const response = await readJob(jobId, owner.headers)
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      jobId,
      state: "failed",
      progress: 50,
      attempt: 4,
      createdAt: "2026-11-29T09:00:00.000Z",
      startedAt: "2026-11-29T09:00:36.000Z",
      finishedAt: "2026-11-29T09:00:37.000Z",
      errorCode: "JOB_FAILED",
    })
  })

  it("возвращает одинаковый ответ публичного сброса и оставляет задачу администратору", async () => {
    const { app } = getTestApplication()
    const account = await createAccount("password")
    const admin = await createAccount()
    await promoteToAdmin(admin)
    useQueuedMail()

    for (const email of [account.user.email, "missing@example.test"]) {
      const response = await app.inject({
        method: "POST",
        url: "/auth/password/reset",
        headers: { origin: "http://localhost" },
        payload: { email },
      })
      expect(response.statusCode).toBe(204)
      expect(response.body).toBe("")
      expect(response.headers["job-id"]).toBeUndefined()
    }

    const { items } = await app.get(JobService).list(SEND_MAIL_JOB)
    expect(items).toHaveLength(1)
    const jobId = items[0].id
    expect((await readJob(jobId, account.headers)).statusCode).toBe(404)
    expect((await readJob(jobId, admin.headers)).statusCode).toBe(200)
  })

  it("публикует маршрут статуса и заголовки почтовых запросов в OpenAPI", () => {
    const { app } = getTestApplication()
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setOpenAPIVersion("3.2.0").build(),
    )
    expect(document.paths["/jobs/{jobId}"]?.get).toMatchObject({
      security: [{ accessCookie: [] }],
      responses: {
        200: {
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/JobStatusResponseDto" },
            },
          },
        },
        401: expect.anything(),
        404: expect.anything(),
      },
    })
    for (const path of ["/account/emailChange", "/account/credentialSetup"]) {
      expect(document.paths[path]?.post?.responses["204"]).toMatchObject({
        headers: { "Job-Id": { schema: { type: "string" } } },
      })
    }
  })
})
