# Фоновые задачи

[← Все эндпоинты](../endpoints.md) · [Обозначения схем](readme.md)

<a id="job-status"></a>

## GET /jobs/:jobId

Возвращает текущее состояние задачи BullMQ. Пример запроса — `GET /jobs/42` с cookie `__Host-accessToken`. Операции [настройки аккаунта](account.md#request-setup) и [смены email](account.md#request-email) возвращают идентификатор задачи в поле `jobId` ответа JSON.

```mermaid
flowchart TD
    accTitle: Статус фоновой задачи
    accDescr: Запрос проверяет действующую сессию и роль пользователя, затем читает задачу и проверяет доступ
    A(["GET /jobs/:jobId"]):::http --> B[("Проверить JWT, UserSession и текущую роль User")]:::data
    B -->|Доступ подтверждён| C[("Прочитать задачу BullMQ по идентификатору")]:::data
    B -->|Нет действующей сессии| U(["401"]):::http
    C --> D{"Задача доступна?"}:::action
    D -->|Да| E(["200 — статус задачи"]):::http
    D -->|Нет| F(["404"]):::http
```

Ответ `200` с `Cache-Control: no-store`.

```json
{
  "jobId": "42",
  "state": "completed",
  "progress": 0,
  "attempt": 1,
  "createdAt": "2026-11-29T09:00:00.000Z",
  "startedAt": "2026-11-29T09:00:01.000Z",
  "finishedAt": "2026-11-29T09:00:02.000Z"
}
```

`state` принимает значения `queued`, `running`, `cancelling`, `cancelled`, `completed`, `failed`. `progress` берётся из задачи и по умолчанию равен 0. `attempt` — число начатых попыток. Даты идут в ISO 8601. Поля `startedAt` и `finishedAt` появляются, когда в очереди есть соответствующие отметки. Для `failed` ответ дополнительно содержит `errorCode: "JOB_FAILED"`.

С действующей сессией администратор видит любую задачу BullMQ. Остальным пользователям доступны собственные задачи `mail.send` с сохранённым владельцем. Задачи без владельца, включая письма публичного сброса пароля и старые записи, доступны администратору. Чужая, недоступная, отсутствующая или очищенная задача даёт одинаковый `404`. Отсутствующая или недействительная сессия даёт `401`. Применяется общий лимит запросов.

Ответ содержит только поля статуса. Успешное завершение `mail.send` означает, что почтовый провайдер принял письмо к отправке. Фактическое получение письма в ящике здесь не отслеживается. Запрос статуса читает данные и не запускает фоновую работу.

**Исходники:** [JobStatusController](../../../../src/endpoints/jobs/controllers/jobStatusController/core/jobStatus.controller.ts), [JobStatusService](../../../../src/endpoints/jobs/services/jobStatusService/core/jobStatus.service.ts), [JobService](../../../../src/infrastructure/jobs/services/jobService/core/job.service.ts), [почтовая задача](auth.md#mail-job).
