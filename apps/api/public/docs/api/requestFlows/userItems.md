# Личная библиотека

[← Все эндпоинты](../endpoints.md) · [Контракт библиотеки](../contracts/librarySpec.md) · [Обозначения](readme.md)

Четыре операции под `/item/:itemId/user` проверяют access-cookie, активную UserSession и существующий User. Параметр `itemId` — ID произведения, по которому сервер находит запись текущего пользователя. JSON передаётся с `Content-Type: application/json`. Неизвестные поля запрещены. Общие ошибки включают 400 при некорректном теле или ObjectId, 401 при недействительном доступе, 403 для CSRF и 429 при превышении лимита запросов. Успешные ответы содержат `Cache-Control: no-store`.

Изменения UserItem и его статистики выполняются одной MongoDB-транзакцией. После коммита изменения для [истории профиля](profile.md#profile-history) объединяются в Redis и записываются в `UserActivity` после пяти минут без изменений. ItemStats получает только ненулевые дельты оценок, избранного, завершённых попыток и обычных библиотечных статусов. SiteStats (тип SiteRatingsStats) обновляется только при изменении суммы или числа оценок. HTTP ждёт завершения транзакции.

Изменяющие операции отвечают 204 без тела.

<a id="user-profile"></a>

## GET /users/:userId

Публичный профиль по ObjectId пользователя в параметре пути `userId` с датой регистрации, ролью, последней известной датой активности по сохранённым сессиям и сводкой библиотеки. В ответе ObjectId пользователя передаётся в поле `userId`. Запрос доступен без cookie.

```mermaid
flowchart TD
    accTitle: Чтение публичного профиля
    accDescr: Проверить ID, прочитать публичные поля пользователя, дату активности по сессиям и сводку библиотеки
    A(["GET /users/:userId"]):::http --> B{"Корректный ObjectId?"}:::action
    B -->|Нет| C(["400 — неверный ID"]):::http
    B -->|Да| D[("Найти публичные поля User")]:::data
    D --> E{"Пользователь существует?"}:::action
    E -->|Нет| F(["404 — пользователь не найден"]):::http
    E -->|Да| G[("Подсчитать видимые записи UserItem с существующим неудалённым Item")]:::data
    E -->|Да| S[("Вычислить последнюю дату по сохранённым UserSession")]:::data
    G --> H(["200 — профиль и сводка"]):::http
    S --> H
```

**Технические подробности.** [Контракт](../contracts/librarySpec.md#публичный-профиль) · [UserProfileService](../../../../src/endpoints/user/services/userProfileService/core/userProfile.service.ts) · [UserItemRepository](../../../../src/entities/userItem/services/userItemRepository/core/userItem.repository.ts)

<a id="user-library"></a>

## QUERY /users/:userId/library/items

Публичная библиотека содержит записи пяти библиотечных статусов. Параметр пути `userId` содержит ObjectId владельца. Для первой страницы на главной передай `libraryContinueStatus` из [ленты](catalog.md#home-feed) в `statuses.anyOf` и используй тот же объект `types`. При `libraryContinueStatus: null` или `"none"` запрос пропускается. Пример тела — `{"statuses":{"anyOf":["inProgress"]},"types":{"anyOf":["movie","series"]}}`.

```mermaid
flowchart TD
    accTitle: Страница библиотеки пользователя
    accDescr: Проверить владельца, найти карточки и вернуть страницу
    A(["QUERY /users/:userId/library/items"]):::http --> B["Проверить ID и параметры, вычислить допустимые статусы и типы"]:::action
    B --> C[("Найти User")]:::data
    C --> D{"Владелец существует?"}:::action
    D -->|Нет| E(["404 — пользователь не найден"]):::http
    D -->|Да| F["Проверить access-cookie, сессию зрителя и курсор"]:::action
    F --> H[("Отобрать записи UserItem с доступными Item, отсортировать и прочитать страницу")]:::data
    H --> L{"Зритель с действующей сессией открыл чужую непустую страницу?"}:::action
    L -->|Да| M[("Прочитать актуальные UserItem зрителя для Item страницы")]:::data
    M --> N["Сформировать карточки с данными владельца и реакцией зрителя при наличии"]:::action
    L -->|Нет| N
    N --> I(["200 — карточки и следующий курсор"]):::http
```

Карточка содержит `itemId`, первый доступный URL постера или `null`, данные владельца в `owner` и сведения о произведении в `details`. Краткий прогресс последней попытки находится в `owner.progress`. В чужой библиотеке `viewer` содержит статус и оценку из актуальной записи зрителя с действующей сессией. В остальных случаях `viewer: null`.

В ответе до 20 карточек. Для следующей страницы повтори параметры и передай `nextCursor` в поле `cursor`. Пустая страница возвращает `200 {"items":[],"nextCursor":null}`. Страницы отражают текущие данные.

**Технические подробности.** [Контракт](../contracts/librarySpec.md#публичный-список-библиотеки) · [UserReadController](../../../../src/endpoints/user/controllers/userReadController/core/userRead.controller.ts) · [UserLibraryService](../../../../src/endpoints/user/services/userLibraryService/core/userLibrary.service.ts) · [UserItemRepository](../../../../src/entities/userItem/services/userItemRepository/core/userItem.repository.ts)

<a id="update"></a>

## PATCH /item/:itemId/user

Создаёт или частично обновляет личную запись. Например, `PATCH /item/507f1f77bcf86cd799439012/user` с телом `{"rating":8}` у новой записи выставит оценку и статус `planned`. Успешный ответ — 204 без тела.

```mermaid
flowchart TD
    accTitle: Сохранение личной записи произведения
    accDescr: Найти текущую запись по произведению и пользователю, применить поля и сохранить изменения со статистикой
    A(["PATCH /item/:itemId/user"]):::http --> B["Проверить доступ и непустое тело"]:::action
    subgraph TX["Транзакция MongoDB"]
        B --> C[("Прочитать действующую UserItem по пользователю и Item")]:::data
        C -->|Отсутствует| I[("Проверить доступность Item и подготовить значения по умолчанию")]:::data
        I -->|Item недоступен| N(["404 — произведение не найдено"]):::http
        I --> P["Применить переданные поля и проверить итоговое состояние"]:::action
        C -->|Найдена| P
        P -->|Новая запись| K[("Удалить истёкший skipped и вставить UserItem")]:::data
        P -->|Есть изменения| U[("Обновить UserItem")]:::data
        P -->|Commit без записи| R(["204 — без тела"]):::http
        K --> V>"Опубликовать изменение UserItem"]:::event
        U --> V
        V --> S[("Применить дельты ItemStats и SiteStats")]:::data
    end
    S -->|Commit| H[("Обновить окно истории в Redis при изменении статуса, оценки или избранного")]:::data
    H --> R
```

Пропущенные поля существующей записи сохраняются. У новой записи по умолчанию статус `planned`, оценка и заметка `null`, избранное выключено. `rating` принимает целое 1–10 или `null` для очистки. Заметку также можно очистить через `null`. Статусы `inProgress`, `onHold`, `completed` и `dropped` создают первую попытку, если её ещё нет. `completed` отмечает последнюю попытку завершённой. `skipped` действует 90 суток и требует отсутствия оценки, избранного, заметки и попыток. `blocked` исключает произведение из рекомендаций бессрочно и сохраняет имеющиеся личные данные.

При первом сохранении недоступный Item даёт 404. Существующую запись можно менять после мягкого удаления Item. Несовместимое состояние или запрещённое завершение дают 409. При конфликте одновременной вставки сервер повторяет транзакцию с чтением уже созданной записи. Повтор тех же значений оставляет запись и историю без изменений.

**Технические подробности.** [Контроллер](../../../../src/endpoints/userItem/controllers/userItemController/core/userItem.controller.ts) · [Сервис](../../../../src/endpoints/userItem/services/userItemService/core/userItem.service.ts) · [DTO](../../../../src/endpoints/userItem/services/userItemService/dto/updateUserItem.body.ts) · [TTL-индекс](../../../../src/entities/userItem/schemas/userItem.schema.ts)

<a id="remove"></a>

## DELETE /item/:itemId/user

Физически удалить личную запись и все её вложенные попытки. **Пример:** `DELETE /item/507f1f77bcf86cd799439012/user`, без тела, access cookie. **Ответ:** 204 без тела.

```mermaid
flowchart TD
    accTitle: Удаление записи библиотеки
    accDescr: В транзакции удалить собственную UserItem и вычесть её статистику и ответить
    A(["DELETE /item/:itemId/user"]):::http --> B["Проверить ID и доступ"]:::action
    subgraph TX["Транзакция MongoDB"]
        C[("Удалить UserItem по пользователю и Item вместе с attempts")]:::data
        C --> V>"Опубликовать изменение UserItem"]:::event
        V --> D[("Вычесть вклад в ItemStats и SiteStats")]:::data
    end
    B --> C
    D -->|Commit| H[("Передать удаление записи в Redis")]:::data
    H --> R(["204 — запись удалена"]):::http
```

Нет/чужая запись — 404; повторное удаление тоже 404. Удаление разрешено и для просроченного skipped, если TTL ещё не удалил его. Item не проверяется и не удаляется. Статистика вычитается из возвращённой удалённой записи в той же транзакции. Удаление отменяет ожидающие события для произведения в текущем окне Redis. Ранее записанные события истории сохраняются. HTTP ждёт commit и попытку записи в Redis.

**Технические подробности:** UserItemController.remove → UserItemService.remove/runMutation → UserItemRepository.write.deleteByFilter → UserItemEventsService.publishChanged с after=null. [Сервис](../../../../src/endpoints/userItem/services/userItemService/core/userItem.service.ts), [репозиторий](../../../../src/entities/userItem/services/userItemRepository/core/userItem.repository.ts).

<a id="create-attempt"></a>

## POST /item/:itemId/user/attempts

Добавить попытку просмотра или прохождения. **Пример:** `POST /item/507f1f77bcf86cd799439012/user/attempts`, `{"progress":30,"unit":"minute"}`, access cookie. **Ответ:** 204 без тела.

```mermaid
flowchart TD
    accTitle: Добавление попытки просмотра
    accDescr: Проверить собственную запись, статус и ограничения попытки, сохранить UserItem и статистику в транзакции
    A(["POST /item/:itemId/user/attempts"]):::http --> B["Проверить доступ"]:::action
    subgraph TX["Транзакция MongoDB"]
        C[("Прочитать действующую UserItem по пользователю и Item")]:::data
        C --> D["Проверить статус, даты, прогресс и ограничения Item / TagItem / Tag"]:::action
        D --> E[("Добавить попытку в UserItem")]:::data
        E --> V>"Опубликовать изменение UserItem"]:::event
        V --> S[("Применить дельту ItemStats при изменении числа завершённых попыток")]:::data
    end
    B --> C
    S -->|Commit| R(["204 — без тела"]):::http
```

Новая попытка разрешена только inProgress/onHold/completed/dropped, иначе 409. По умолчанию isCompleted=false, progress=null, unit=minute, даты=null; `{}` допустим. Попытка **не меняет статус UserItem**. unit=episode разрешён только сериалам; percent не выше 100; завершение игры без определённого конца и незавершённого сезона запрещено по TagItem/Tag. Ошибки формата/дат/единиц — 400, ограничения завершения — 409, нет собственной активной записи — 404. Обработчик события обновляет статистику в той же транзакции. Изменения одних попыток оставляют окно истории в Redis без изменений, HTTP ждёт commit.

**Технические подробности:** UserItemController.createAttempt → UserItemService.createAttempt/mutate/validateCompletion → UserItemRepository и при необходимости ItemRepository/TagItemRepository.checkHasTagKeys → UserItemEventsService.publishChanged. [Сервис](../../../../src/endpoints/userItem/services/userItemService/core/userItem.service.ts), [DTO](../../../../src/endpoints/userItem/services/userItemService/dto/createAttempt.body.ts).

<a id="update-attempt"></a>

## PATCH /item/:itemId/user/attempts/:attemptId

Изменить прогресс, даты или завершённость конкретной попытки. **Пример:** `PATCH /item/507f1f77bcf86cd799439012/user/attempts/507f1f77bcf86cd799439013`, `{"progress":60}`, access cookie. **Ответ:** 204 без тела.

```mermaid
flowchart TD
    accTitle: Изменение попытки просмотра
    accDescr: Найти попытку в собственной UserItem, проверить изменения и сохранить попытки со статистикой в одной транзакции
    A(["PATCH /item/:itemId/user/attempts/:attemptId"]):::http --> B["Проверить ID, непустое тело и доступ"]:::action
    subgraph TX["Транзакция MongoDB"]
        C[("Прочитать свою неистёкшую UserItem и найти attemptId")]:::data
        C --> D["Проверить даты, прогресс и ограничения Item / TagItem / Tag"]:::action
        D --> E[("Сохранить попытки в UserItem")]:::data
        E --> V>"Опубликовать изменение UserItem"]:::event
        V --> S[("Применить дельту ItemStats при изменении числа завершённых попыток")]:::data
    end
    B --> C
    S -->|Commit| R(["204 — без тела"]):::http
```

Пустое изменение — 400; неизвестная попытка/отсутствующая или чужая UserItem — 404. Те же ограничения дат/единиц/процентов и завершения, что при создании попытки; изменение попытки не меняет статус UserItem. В отличие от создания, отдельной проверки допустимости статуса для добавления здесь нет. ItemStats обновляется при изменении числа завершённых попыток. SiteStats и окно истории в Redis остаются без изменений. HTTP ждёт commit.

**Технические подробности:** UserItemController.updateAttempt → UserItemService.updateAttempt/mutate/validateUserItem/validateCompletion. [Контроллер](../../../../src/endpoints/userItem/controllers/userItemController/core/userItem.controller.ts), [сервис](../../../../src/endpoints/userItem/services/userItemService/core/userItem.service.ts), [DTO](../../../../src/endpoints/userItem/services/userItemService/dto/updateAttempt.body.ts).

При фактическом изменении событие передаёт снимки UserItem до и после записи. Ошибка обработчика статистики откатывает транзакцию. Обработчик истории регистрирует запись в Redis после commit только при изменении статуса, оценки или избранного, включая создание и удаление. Сбой Redis журналируется после сохранения UserItem.

**Исходники событий и обработчиков.** [UserItemEventsService](../../../../src/endpoints/userItem/services/userItemEventsService/core/userItemEvents.service.ts), [UserItemStatsService](../../../../src/endpoints/userItem/services/userItemStatsService/core/userItemStats.service.ts), [LibraryActivityService](../../../../src/endpoints/userItem/services/libraryActivityService/core/libraryActivity.service.ts), [ItemStatsRepository.applyChanges](../../../../src/entities/itemStats/services/itemStatsRepository/core/itemStats.repository.ts), [SiteRatingsStatsRepository.applyChanges](../../../../src/entities/siteStats/services/siteRatingsStatsRepository/core/siteRatingsStats.repository.ts).
