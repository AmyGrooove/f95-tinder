# Аккаунт

[← Все эндпоинты](../endpoints.md) · [Авторизация и сессии](auth.md) · [Обозначения](readme.md)

Все операции используют cookie `__Host-accessToken`, проверяют подпись и срок JWT, активную сессию пользователя и существование User. JSON передаётся с `Content-Type: application/json`. Неизвестные поля запрещены. Общие ошибки — 400 для неверных входных данных, 401 при отсутствии действующего доступа, 403 при проверке CSRF, 429 при превышении лимита. Успешные ответы имеют `Cache-Control: no-store`.

<a id="whoami"></a>

## GET /account/whoami

`GET /account/whoami` с access-cookie и без тела возвращает 200 с `user` (`userId`, `username`, `displayName`, `avatarUrl`, `role`, `language`) и `session` (`sessionId`, `country`, `expiresAt` в ISO 8601). При отсутствии записи настроек `user.language` равен `ru`.

```mermaid
flowchart TD
    accTitle: Кто сейчас вошёл
    accDescr: Проверить access JWT, параллельно прочитать пользователя, его настройки и активную сессию
    A(["GET /account/whoami"]):::http --> B["Проверить access JWT"]:::action
    B --> C[("Прочитать User, UserSettings и активную UserSession")]:::data
    C --> D["Проверить наличие пользователя и сессии, определить язык"]:::action
    D --> E(["200 — пользователь и текущая сессия"]):::http
```

Чтения User, UserSettings и UserSession идут параллельно без общей транзакции. HTTP ждёт завершения всех трёх чтений. Если пользователь или сессия отсутствуют, сервер отвечает 401.

**Технические подробности:** [AccountController.whoami](../../../../src/endpoints/account/controllers/accountController/core/account.controller.ts) → [AccountService.whoami](../../../../src/endpoints/account/services/accountService/core/account.service.ts) → AuthService.getSession/UserRepository.read.findById. [Response DTO](../../../../src/endpoints/account/services/accountService/dto/whoami.response.ts).

<a id="settings"></a>

## PATCH /account/settings

Передай JSON `{"language":"en"}`. Поле `language` обязательно и принимает `ru` или `en`. Успешный ответ — `204 No Content` с `Cache-Control: no-store`, включая повторную запись того же языка. Сохранённое значение доступно в `user.language` через `GET /account/whoami`.

```mermaid
flowchart TD
    accTitle: Изменение языка интерфейса
    accDescr: Проверить запрос, пользователя и сессию, затем сохранить язык в настройках аккаунта
    A(["PATCH /account/settings"]):::http --> B["Проверить JSON и access JWT"]:::action
    B --> C[("Прочитать User и активную UserSession")]:::data
    C --> D{"Пользователь и сессия найдены?"}
    D -->|Нет| E(["401 — нет доступа"]):::http
    D -->|Да| F[("Сохранить язык в UserSettings.locale")]:::data
    F --> G(["204 — язык сохранён"]):::http
```

Сервер ждёт атомарную запись в `UserSettings`. При первой записи настройки создаются с привязкой к пользователю. Недопустимое тело даёт 400, отклонение общей CSRF-защитой — 403. Для запроса действуют общие ограничения размера тела, формата и частоты запросов (413, 415, 429).

[AccountController](../../../../src/endpoints/account/controllers/accountController/core/account.controller.ts) · [AccountService](../../../../src/endpoints/account/services/accountService/core/account.service.ts) · [DTO запроса](../../../../src/endpoints/account/services/accountService/dto/accountSettings.body.ts)

<a id="put-avatar"></a>

## PUT /account/avatar

Заменяет аватар текущего пользователя. Запрос содержит access-cookie и один файл `avatar` в `multipart/form-data`. Успешный ответ — `200 { avatarUrl }`.

```mermaid
flowchart TD
    accTitle: Загрузка своего аватара
    accDescr: Сохранить новый аватар и поставить очистку прежнего объекта в очередь по событию
    A(["PUT /account/avatar"]):::http --> B["Проверить сессию и multipart"]:::action
    B --> C["Проверить файл и преобразовать в WebP"]:::action
    C --> D[("Загрузить объект в S3")]:::data
    D --> E[("Атомарно заменить User.avatar")]:::data
    E -->|Сбой записи| F[/"Попытаться удалить новый объект из S3"/]:::external
    E -->|Ссылка изменилась| G>"Опубликовать изменение аватара"]:::event
    G --> H[("Поставить очистку прежнего ключа в BullMQ")]:::data
    H -->|Поставлено| R(["200 — URL аватара"]):::http
    H -.-> J[/"В фоне удалить прежний объект из S3"/]:::external
    H -->|Сбой очереди| K[/"Попытаться удалить объект напрямую"/]:::external
    K --> R
    E -->|Та же ссылка| R
```

Форматы — JPEG, PNG, WebP и AVIF. Ограничения входа — 5 МиБ, до 4 000 пикселей на сторону и до 16 млн пикселей суммарно. Выход — кадрированное изображение WebP до 512 × 512 без увеличения исходника. Некорректный файл или дополнительные поля дают 400, превышение размера файла — 413, сбой хранилища при загрузке или отсутствие публичного URL — 503. В `User.avatar` записывается `MediaSrc` типа `avatar` с ключом файла. Публичный URL формируется из ключа и настроенного адреса хранилища.

MongoDB возвращает прежнюю ссылку из той же атомарной операции, которая записывает новую. Подписчик ставит очистку в очередь, если у прежней ссылки был тип источника `storageKey` и этот ключ больше не используется новым аватаром. При недоступности очереди подписчик пробует удалить файл напрямую. После успешной постановки HTTP отвечает до удаления. При ошибке запроса после загрузки и до успешной записи интерцептор пытается удалить новый файл.

<a id="delete-avatar"></a>

## DELETE /account/avatar

`DELETE /account/avatar` с access-cookie очищает аватар текущего пользователя. Успешный ответ — 204, включая случай, когда аватара уже нет.

```mermaid
flowchart TD
    accTitle: Удаление своего аватара
    accDescr: Очистить аватар и поставить удаление прежнего объекта в очередь по событию
    A(["DELETE /account/avatar"]):::http --> B["Проверить сессию"]:::action
    B --> C[("Атомарно очистить User.avatar")]:::data
    C -->|Ссылка удалена| D>"Опубликовать изменение аватара"]:::event
    D --> E[("Поставить очистку прежнего ключа в BullMQ")]:::data
    E -->|Поставлено| R(["204 — аватар отсутствует"]):::http
    E -.-> J[/"В фоне удалить прежний объект из S3"/]:::external
    E -->|Сбой очереди| K[/"Попытаться удалить объект напрямую"/]:::external
    K --> R
    C -->|Аватара уже нет| R
```

После успешной записи `GET /account/whoami` возвращает `avatarUrl: null`. Подписчик использует прежнюю ссылку, которую вернула атомарная операция, и запускает [ту же очистку ключа](#put-avatar) для источника `storageKey`. Сбой очистки фиксируется в журнале, ответ остаётся 204. Карточки в поиске используют текущий источник аватара из MongoDB.

**Технические подробности.** [AccountAvatarController](../../../../src/endpoints/account/controllers/accountAvatarController/core/accountAvatar.controller.ts) · [AccountAvatarService](../../../../src/endpoints/account/services/accountAvatarService/core/accountAvatar.service.ts) · [AccountAvatarEventsService](../../../../src/endpoints/account/services/accountAvatarEventsService/core/accountAvatarEvents.service.ts) · [AccountAvatarCleanupService](../../../../src/endpoints/account/services/accountAvatarCleanupService/core/accountAvatarCleanup.service.ts) · [Обработка изображений](../../../../agents/storage.md)

<a id="display-name"></a>

## PATCH /account/displayName

Изменить отображаемое имя. **Пример:** `PATCH /account/displayName`, тело `{"displayName":"Тихий лис"}`, access cookie. **Ответ:** 204 без тела.

```mermaid
flowchart TD
    accTitle: Изменение отображаемого имени
    accDescr: Проверить имя и активную сессию, записать displayName в User и дождаться сохранения перед ответом
    A(["PATCH /account/displayName"]):::http --> B["Проверить имя и access JWT"]:::action
    B --> C[("Проверить активную UserSession")]:::data
    C --> D[("Обновить displayName — User")]:::data
    D --> E(["204 — имя сохранено"]):::http
```

Имя обрезается по краям, должно быть непустым и не длиннее 40 символов. User не читается отдельно: его существование устанавливается результатом атомарного update. Без отдельной транзакции между проверкой сессии и записью. Если User исчез — 401. HTTP ждёт запись; очередей и внешних обращений нет. Потеря ответа не отменяет изменение. Поисковый индекс обновится [независимой синхронизацией](catalog.md#search-sync).

**Технические подробности:** [AccountController.updateDisplayName](../../../../src/endpoints/account/controllers/accountController/core/account.controller.ts) → [AccountService.updateDisplayName](../../../../src/endpoints/account/services/accountService/core/account.service.ts) → UserRepository.write.updateById. [DTO](../../../../src/endpoints/account/services/accountService/dto/displayName.body.ts).

<a id="username"></a>

## PATCH /account/username

Изменить уникальный логин. **Пример:** `PATCH /account/username`, тело `{"username":"quietfox042"}`, access cookie. **Ответ:** 204 без тела.

```mermaid
flowchart TD
    accTitle: Изменение логина
    accDescr: Проверить формат логина и активную сессию, атомарно изменить User с защитой уникального индекса
    A(["PATCH /account/username"]):::http --> B["Нормализовать логин и проверить JWT"]:::action
    B --> C[("Проверить активную UserSession")]:::data
    C --> D[("Обновить уникальный username — User")]:::data
    D --> E(["204 — логин сохранён"]):::http
```

Логин обрезается, приводится к нижнему регистру, содержит только латинские строчные буквы, цифры и `_`, максимум 32 символа. Уникальность гарантирует индекс User; конфликт даёт 409. Отсутствие User при update даёт 401. Транзакции между проверкой сессии и update нет, фон/внешние вызовы не запускаются; HTTP ждёт запись. Поиск отражает новое имя после независимой синхронизации индекса.

**Технические подробности:** [AccountController.updateUsername](../../../../src/endpoints/account/controllers/accountController/core/account.controller.ts) → [AccountService.updateUsername](../../../../src/endpoints/account/services/accountService/core/account.service.ts) → UserRepository.write.updateById. [DTO](../../../../src/endpoints/account/services/accountService/dto/username.body.ts), [User schema](../../../../src/entities/user/schemas/user.schema.ts).

<a id="password"></a>

## PATCH /account/password

Изменить существующий пароль, оставить текущее устройство и завершить остальные сессии. **Пример:** `PATCH /account/password`, `{"currentPassword":"old-example-password","newPassword":"new-example-password"}`, access cookie. **Ответ:** 204 без тела и новые access/refresh cookies.

```mermaid
flowchart TD
    accTitle: Изменение пароля аккаунта
    accDescr: Проверить сессию и старый пароль, одной транзакцией заменить пароль, обновить текущую сессию и удалить другие, после commit установить cookies
    A(["PATCH /account/password"]):::http --> Z["Проверить access JWT"]:::action
    Z --> B[("Прочитать User и активную UserSession")]:::data
    B --> C["Проверить старый пароль; хешировать новый"]:::action
    subgraph TX["Транзакция MongoDB"]
        D[("Условно заменить passwordHash — User")]:::data
        D --> E[("Обновить refresh-хеш текущей UserSession")]:::data
        E --> F[("Удалить остальные UserSession")]:::data
    end
    C --> D
    F -->|Commit| G["Установить новые cookies"]:::action
    G --> H(["204 — пароль изменён"]):::http
```

JWT проверяется до чтения. Пароли — минимум 8 символов, максимум 72 UTF-8 байта. Отсутствие пароля у кодового аккаунта — 409, неверный текущий пароль — 401. Условная запись проверяет исходный passwordHash, ротация текущей сессии повторно проверяет владельца и срок. Другие сессии удаляются, включая истёкшие. Любая ошибка внутри транзакции откатывает все три изменения; cookies устанавливаются после commit. Ошибка доставки ответа не отменяет новый пароль/refresh-хеш. Фона и внешних обращений нет; дополнительный лимит — 5 запросов в минуту.

**Технические подробности:** [AccountCredentialsController.updatePassword](../../../../src/endpoints/account/controllers/accountCredentialsController/core/accountCredentials.controller.ts) → [AccountService.updatePassword](../../../../src/endpoints/account/services/accountService/core/account.service.ts) → MongoTransactionService.run, UserRepository.write.updateByFilter, AuthService.issueTokens, [UserSessionRepository.updateRefreshToken/deleteOthers](../../../../src/entities/userSession/services/userSessionRepository/core/userSession.repository.ts), SecurityCookieService.setAuthCookies. [DTO](../../../../src/endpoints/account/services/accountService/dto/password.body.ts).

<a id="request-setup"></a>

## POST /account/credentialSetup

Начать привязку email и пароля к аккаунту, созданному по секретному коду. **Пример:** `POST /account/credentialSetup`, `{"email":"reader@example.com","password":"example-password","accessCode":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}`, access cookie. **Ответ:** 204 без тела с заголовком `Job-Id` для [чтения статуса](jobs.md#job-status).

```mermaid
flowchart TD
    accTitle: Запрос привязки email и пароля
    accDescr: Проверить кодовый аккаунт и свободный email, сохранить подтверждение в Redis и дождаться очереди письма без ожидания его доставки
    A(["POST /account/credentialSetup"]):::http --> B[("Прочитать User и активную UserSession")]:::data
    B --> C["Проверить секретный код, свободный email и паузу повторной отправки"]:::action
    C --> D[("Сохранить подтверждение и cooldown — Redis")]:::data
    D --> Q{{"Добавить mail.send с владельцем"}}:::queue
    Q -->|Поставлено| R(["204 — Job-Id в заголовке"]):::http
    Q -.-> J[["Джоба отправки письма"]]:::job
    J --> X[/"Передать письмо в Resend"/]:::external
    Q -->|Ошибка постановки| F[("Условно удалить своё подтверждение и cooldown")]:::data
    F --> E(["503 — очередь недоступна"]):::http
```

У User должны отсутствовать email и passwordHash; иначе 409. Сверяется SHA-256 текущего 32-символьного accessCode, неверный — 401. Занятый email — 409. Email нормализуется; новый пароль хешируется. В Redis сохраняются userId/email/passwordHash/accessCodeHash/codeHash и 3 попытки на 4 часа; cooldown 60 секунд проверяется и сохраняется Lua атомарно. Новый допустимый запрос заменяет предыдущее подтверждение. User пока не меняется.

MongoDB-транзакции нет. MailService напрямую ожидает JobService, без промежуточного события. 429 — cooldown или лимит 5/мин. Ошибка enqueue даёт 503 после условного удаления именно своего pending/cooldown; ошибка cleanup только логируется, данные Redis могут сохраниться до TTL. Успешная постановка не гарантирует доставку письма; HTTP выполнения [общей почтовой джобы](auth.md#mail-job) не ждёт.

**Технические подробности:** [AccountSetupController.requestSetup](../../../../src/endpoints/account/controllers/accountSetupController/core/accountSetup.controller.ts) → [AccountSetupService.requestSetup/getSetupUserId](../../../../src/endpoints/account/services/accountSetupService/core/accountSetup.service.ts) → UserRepository, Redis.eval, MailService.send. [DTO](../../../../src/endpoints/account/services/accountSetupService/dto/setup.body.ts), [ACCOUNT_CONFIRMATION](../../../../src/endpoints/account/static/ACCOUNT_CONFIRMATION.ts), [MailService](../../../../src/infrastructure/mail/services/mailService/core/mail.service.ts).

<a id="confirm-setup"></a>

## PATCH /account/credentialSetup

Подтвердить привязку кодом из письма. **Пример:** `PATCH /account/credentialSetup`, `{"code":"123456"}`, access cookie. **Ответ:** 204 без тела; текущие cookies и сессии сохраняются.

```mermaid
flowchart TD
    accTitle: Подтверждение email и пароля
    accDescr: Проверить доступ и кодовый аккаунт, атомарно погасить Redis-код, затем одной условной записью привязать email и пароль и отключить секретный код
    A(["PATCH /account/credentialSetup"]):::http --> B[("Проверить User и активную UserSession")]:::data
    B --> C[("Проверить и погасить подтверждение — Redis")]:::data
    C --> D[("Условно записать email и passwordHash, убрать accessCodeHash — User")]:::data
    D --> E(["204 — привязка завершена"]):::http
```

Код — 6 цифр. Проверяются владельцы/TTL/число попыток и bcrypt-хеш; неверная попытка уменьшает счётчик без продления TTL, после третьей подтверждение удаляется. User обновляется только при всё ещё пустых email/passwordHash и совпавшем исходном accessCodeHash. 400 — неверный/истёкший/уже использованный код или изменившийся аккаунт; 409 — аккаунт уже настроен либо email занят. MongoDB-транзакции и общей транзакции с Redis нет: код расходуется до записи, ошибка MongoDB его не восстанавливает. Нужно запросить новый код. HTTP ждёт обе операции; почта, очередь и события здесь не вызываются.

**Технические подробности:** [AccountSetupController.confirmSetup](../../../../src/endpoints/account/controllers/accountSetupController/core/accountSetup.controller.ts) → [AccountSetupService.confirmSetup/consumeSetup](../../../../src/endpoints/account/services/accountSetupService/core/accountSetup.service.ts) → [ConfirmationService.consume](../../../../src/endpoints/auth/services/confirmationService/core/confirmation.service.ts), [CONFIRMATION_SCRIPT](../../../../src/endpoints/auth/services/confirmationService/static/CONFIRMATION_SCRIPT.ts), UserRepository.write.updateByFilter. [DTO](../../../../src/endpoints/account/services/accountSetupService/dto/confirmSetup.body.ts).

<a id="request-email"></a>

## POST /account/emailChange

Запросить смену email у аккаунта с паролем. **Пример:** `POST /account/emailChange`, `{"email":"new-reader@example.com","currentPassword":"example-password"}`, access cookie. **Ответ:** 204 без тела с заголовком `Job-Id` для [чтения статуса](jobs.md#job-status).

```mermaid
flowchart TD
    accTitle: Запрос смены email
    accDescr: Проверить пароль и свободный email, сохранить подтверждение в Redis и поставить письмо на новый адрес, не ожидая фоновой доставки
    A(["POST /account/emailChange"]):::http --> B[("Прочитать User и активную UserSession")]:::data
    B --> C["Проверить пароль, свободный email и cooldown"]:::action
    C --> D[("Сохранить подтверждение и cooldown — Redis")]:::data
    D --> Q{{"Добавить mail.send с владельцем"}}:::queue
    Q -->|Поставлено| R(["204 — Job-Id в заголовке"]):::http
    Q -.-> J[["Джоба отправки письма"]]:::job
    J --> X[/"Передать письмо в Resend"/]:::external
    Q -->|Ошибка постановки| F[("Условно удалить своё подтверждение и cooldown")]:::data
    F --> E(["503 — очередь недоступна"]):::http
```

User должен иметь email и пароль — иначе 409; неверный пароль — 401; занятый email, включая собственный текущий, — 409. Redis хранит новый и исходный email, исходный passwordHash, userId/codeHash/3 попытки на 4 часа. Cooldown — 60 секунд, лимит — 5/мин. User ещё не меняется. Транзакции нет; ожидание постановки, ошибка 503 и условный cleanup работают [как при привязке](account.md#request-setup). Доставка — [в фоне](auth.md#mail-job), без событий. Возможный сбой Redis-cleanup логируется и не подменяет 503.

**Технические подробности:** [AccountEmailController.requestEmail](../../../../src/endpoints/account/controllers/accountEmailController/core/accountEmail.controller.ts) → [AccountEmailService.requestEmail/getAccountCredentials](../../../../src/endpoints/account/services/accountEmailService/core/accountEmail.service.ts) → UserRepository, Redis.eval, MailService.send → JobService.add. [DTO](../../../../src/endpoints/account/services/accountEmailService/dto/email.body.ts), [ACCOUNT_CONFIRMATION](../../../../src/endpoints/account/static/ACCOUNT_CONFIRMATION.ts).

<a id="confirm-email"></a>

## PATCH /account/emailChange

Подтвердить новый адрес. **Пример:** `PATCH /account/emailChange`, `{"code":"123456"}`, access cookie. **Ответ:** 204 без тела, без ротации cookies и удаления сессий.

```mermaid
flowchart TD
    accTitle: Подтверждение нового email
    accDescr: Проверить активный аккаунт, погасить код в Redis и условно заменить email у User с прежними email и passwordHash
    A(["PATCH /account/emailChange"]):::http --> B[("Проверить User и активную UserSession")]:::data
    B --> C[("Проверить и погасить подтверждение — Redis")]:::data
    C --> D[("Условно заменить email — User")]:::data
    D --> E(["204 — email изменён"]):::http
```

Account должен иметь пароль и email. Код проверяется и атомарно расходуется [общим механизмом](account.md#confirm-setup). Запись User проверяет исходные email и passwordHash из pending. 400 — неверный код или состояние User изменилось; 409 — привязка не завершена либо новый email занят; 401 — нет доступа. Транзакции между Redis и MongoDB нет, ошибкой записи уже погашенный код не восстанавливается. HTTP ждёт сохранения; внешних вызовов, очередей и событий нет.

**Технические подробности:** [AccountEmailController.confirmEmail](../../../../src/endpoints/account/controllers/accountEmailController/core/accountEmail.controller.ts) → [AccountEmailService.confirmEmail/consumeEmail](../../../../src/endpoints/account/services/accountEmailService/core/accountEmail.service.ts) → ConfirmationService.consume, UserRepository.write.updateByFilter. [DTO](../../../../src/endpoints/account/services/accountEmailService/dto/confirmEmail.body.ts), [UserRepository](../../../../src/entities/user/services/userRepository/core/user.repository.ts), [общий контракт](../contracts/accountAndAuthSpec.md).
