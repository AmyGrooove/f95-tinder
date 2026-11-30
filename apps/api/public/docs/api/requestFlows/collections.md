# Подборки

[← Все эндпоинты](../endpoints.md) · [Контракт подборок](../contracts/collectionsSpec.md) · [Обозначения](readme.md)

Метаданные, статистика и состав доступны публично. Оба маршрута чтения проверяют переданную access cookie и при действующей сессии добавляют данные зрителя. Создание, редактирование, удаление, изменение и сброс личной реакции требуют access cookie: JWT → активная собственная UserSession + существующий User. Для изменения или удаления подборки проверяется также author. Все параметры `:collectionId` — ObjectId подборки. JSON передаётся с `Content-Type: application/json`. Неизвестные поля запрещены. Все ответы имеют `Cache-Control: no-store`. Общие ошибки включают 400 для некорректных данных, 401 для недействительной авторизации, 403 для CSRF и 429 для throttling.

Загрузка обложки обращается к S3 и обрабатывает изображение. Остальные операции работают с MongoDB. Включение Item в подборку не меняет UserItem и вкус пользователя. Отдельный обработчик изменений TagItem поддерживает автоматические подборки. Обновление поиска происходит [независимым фоном](catalog.md#search-sync).

<a id="get"></a>

## GET /collections/:collectionId

Запрос `GET /collections/507f1f77bcf86cd799439011` без тела возвращает 200 с заголовком `Collection-Version` и JSON с полями `author`, `isSiteCollection`, `type`, `title`, `description`, `posterUrl`, `blocks`, `createdAt`, `updatedAt` и `summary`. Для пустой подборки `summary` равен `{"itemCount":0,"ratingAverage":null,"ratingsCount":0,"favoritesCount":0}`. Автор представлен объектом `{userId, username, avatarUrl, displayName}` или `null`. У обоих видов блоков есть `blockId`. Item внутри групп загружаются отдельно.

Для публичного ответа язык текста выбирается по `Accept-Language`. Запрос автора с `?view=editor` требует действующей сессии и возвращает оба перевода метаданных и блоков. Если сессия отсутствует или недействительна, ответ 401. Если вошедший пользователь не автор, ответ 404.

При действующей сессии ответ добавляет `viewer`, например `{"isFavorite":false,"isFollowed":true,"rating":null,"isHidden":false,"progress":2}`. У гостя поле отсутствует. `progress` считается по всему доступному составу, независимо от наличия сохранённой реакции, фильтров и пагинации.

```mermaid
flowchart TD
    accTitle: Открытие подборки
    accDescr: Проверить сессию и доступ к режиму редактора, прочитать данные подборки и выбрать формат текста
    A(["GET /collections/:collectionId"]):::http --> B["Проверить формат ID и значение view"]:::action
    B --> Q{"Передана cookie или выбран редактор?"}:::action
    Q -->|Нет| C[("Прочитать неудалённую Collection")]:::data
    Q -->|Да| S["Проверить токен, сессию и пользователя"]:::action
    S -->|Недействительна| X(["401"]):::response
    S -->|Действительна| C
    C -->|Найдена| O{"Редактор запрошен другим пользователем?"}:::decision
    O -->|Да| N
    O -->|Нет| U[("Прочитать автора и статистику, при действующей сессии также реакцию и прогресс")]:::data
    C -->|Отсутствует| N(["404"]):::response
    U --> L["Выбрать перевод или собрать оба перевода для редактора"]:::action
    L --> D(["200 — метаданные, блоки, summary и опциональный viewer"]):::response
```

После чтения Collection сервис параллельно запрашивает публичные поля автора, число доступных Item, агрегаты UserCollection и среднее из SiteStats.collectionRatings для сглаживания рейтинга. Если запись автора отсутствует, `author` равен `null`. `isSiteCollection` определяется по наличию ссылки на автора. `posterUrl` содержит URL первого доступного постера или `null`. Контроллер передаёт версию прочитанной подборки в заголовке `Collection-Version` и открывает этот заголовок для разрешённых CORS-запросов. Отсутствующая и soft-deleted подборка дают одинаковый 404. Все операции выполняются без записи и общей транзакции.

**Технические подробности:** CollectionReadController.getById → CollectionService.getById/mapResponse → CollectionRepository.findNotDeletedById. [Контроллер](../../../../src/endpoints/collection/controllers/collectionReadController/core/collectionRead.controller.ts), [сервис](../../../../src/endpoints/collection/services/collectionService/core/collection.service.ts), [репозиторий](../../../../src/entities/collection/services/collectionRepository/core/collection.repository.ts), [response DTO](../../../../src/endpoints/collection/services/collectionService/dto/collection.response.ts).

<a id="items"></a>

## QUERY /collections/:collectionId/items

Первый запрос передаёт `{}` или параметры чтения. Следующие передают `cursor` из `nextCursor`. Пример главной — `{"types":["movie","series"],"isItemStatusFilteringEnabled":true,"isMetadataIncluded":true}`. Пример Баттла — `{"mode":"flat","isItemStatusFilteringEnabled":true}`. При наличии access-cookie сервер проверяет зрителя. См. [контракт выдачи Item](../contracts/collectionsSpec.md#выдача-item).

```mermaid
flowchart TD
    accTitle: Чтение состава подборки
    accDescr: Проверить запрос и при необходимости сессию, прочитать подборку и вернуть страницу произведений с учётом фильтров
    A(["QUERY /collections/:collectionId/items"]):::http --> B["Проверить ID и тело"]:::action
    B --> C{"Передана access-cookie?"}:::decision
    C -->|Да| D["Проверить JWT, UserSession и User"]:::action
    C -->|Нет| E[("Прочитать Collection")]:::data
    D -->|Сессия действительна| E
    D -->|Сессия недействительна| U(["401"]):::response
    E --> F["Проверить область курсора"]:::action
    F --> J[("Применить условия, в том числе исключения по статусам при включённом фильтре у вошедшего зрителя, и прочитать до 20 произведений")]:::data
    J --> P{"Есть произведения на странице?"}:::decision
    P -->|Да| Q[("Прочитать текущее среднее сайта")]:::data
    Q --> R["Вычислить общий рейтинг произведений"]:::action
    R --> K["Собрать локализованные блоки или карточки, курсор и запрошенные метаданные"]:::action
    P -->|Нет| K
    K --> L(["200 — страница состава"]):::response
```

При `isItemStatusFilteringEnabled: true` сервер исключает произведения со статусами вошедшего зрителя `onHold`, `completed` и `dropped`. Гостевой запрос игнорирует флаг. Эти исключения и ограничение типов применяются до пагинации. Порядок задаётся через `sorting`, например `{"sorting":{"sort":"title","language":"en"}}`. После отбора страницы `ratingAverage` вычисляется по [формуле общего рейтинга](../readme.md#item-rating). Карточки в обоих режимах содержат `itemId` и два поля, допускающих null. `posterUrl` содержит URL первого доступного постера, а `viewer` — статус и личную оценку из актуальной записи зрителя или null. Группы сохраняют `blockId` между порциями. При фильтрации пустая страница без видимых Item не содержит текста. Недействительная cookie даёт 401, отсутствующая подборка — 404, несоответствие курсора — 400. Маршрут выполняет только чтение.

<a id="create"></a>

## POST /collections

Создать подборку от текущего пользователя. **Пример:** `POST /collections`, `{"title":{"ru":"Вечернее кино"},"type":"custom"}`, access cookie. **Ответ:** 201, например `{"collectionId":"507f1f77bcf86cd799439011"}`.

```mermaid
flowchart TD
    accTitle: Создание подборки
    accDescr: Проверить пользователя, название и блоки, создать подборку и её состав и записать событие одной транзакцией
    A(["POST /collections"]):::http --> B["Проверить доступ, название, блоки и ссылки на группы"]:::action
    subgraph TX["Транзакция MongoDB"]
        C[("Проверить неудалённые Item, если передан состав")]:::data
        C --> D[("Создать Collection с author = текущий User")]:::data
        D --> E[("Создать ItemCollection, если передан состав")]:::data
        E --> P>"Опубликовать collectionCreated"]:::event
        P --> G[("Записать историю в подписчике")]:::data
    end
    B --> C
    G -->|Commit| F(["201 — collectionId"]):::http
```

Название должно быть заполнено хотя бы на одном языке. Проверяются уникальные ID блоков и Item, корректность group/text и принадлежность каждого item.groupId итоговой группе. Отсутствующий или удалённый Item даёт 404, а неверная структура, дубли или пустое название дают 400. Подборка, состав и событие `collectionCreated` сохраняются одной транзакцией. При пустом составе запросы к Item и ItemCollection пропускаются. Потерянный ответ не откатывает создание.

**Технические подробности:** [CollectionController.create](../../../../src/endpoints/collection/controllers/collectionController/core/collection.controller.ts) → [CollectionService.create/prepareBlock](../../../../src/endpoints/collection/services/collectionService/core/collection.service.ts) → CollectionAuthService.authenticate → MongoTransactionService.run → ItemRepository.findNotDeletedByIds, CollectionRepository.write.create, ItemCollectionRepository.createForCollection. [DTO](../../../../src/endpoints/collection/services/collectionService/dto/createCollection.body.ts).

<a id="update"></a>

## PATCH /collections/:collectionId

Изменить собственную подборку и её состав с проверкой версии. Поля blocks и items группируют операции add, update, move и remove. Если GET вернул `Collection-Version: 0`, клиент отправляет `PATCH /collections/507f1f77bcf86cd799439011` с access cookie и телом `{"version":0,"title":{"ru":"Кино на выходные"}}`. Успешный ответ 204 приходит без тела. Версия увеличивается при сохранении.

```mermaid
flowchart TD
    accTitle: Редактирование собственной подборки
    accDescr: Проверить доступ, автора, версию, блоки и состав, сохранить подборку и событие одной транзакцией
    A(["PATCH /collections/:collectionId + version"]):::http --> B["Проверить доступ и непустое изменение"]:::action
    subgraph TX["Транзакция MongoDB"]
        C[("Прочитать Collection; проверить автора и version")]:::data
        C --> D["Проверить итоговые блоки, группы и Item"]:::action
        D --> E[("Условно обновить Collection и увеличить version")]:::data
        E --> F[("Добавить, переместить или удалить ItemCollection")]:::data
        F --> P>"Опубликовать collectionUpdated"]:::event
        P --> H[("Записать историю в подписчике")]:::data
    end
    B --> C
    H -->|Commit| G(["204 — без тела"]):::http
```

Чужая, принадлежащая сайту (author=null), отсутствующая или удалённая Collection — одинаковый 404. Устаревшая версия или предел Number.MAX_SAFE_INTEGER — 409. Проверяются итоговый порядок блоков, уникальность, отсутствие конфликтующих добавлений/удалений, доступные группы, наличие удаляемых memberships и неудалённые добавляемые Item. Невалидная структура/пустое изменение — 400; нет Item — 404. Удаление группы удаляет связанные ItemCollection, кроме перенесённых в сохранённые группы. Все чтения/записи состава и условная запись версии используют одну session; сбой откатывает их вместе. HTTP ждёт commit, очередей и postcommit-вызовов нет.

**Технические подробности:** CollectionController.update → CollectionService.update/prepareUpdatedBlocks → [CollectionRepository.updateVersioned](../../../../src/entities/collection/services/collectionRepository/core/collection.repository.ts), [ItemCollectionRepository.findByCollectionAndItems/upsertForCollection/removeForCollection](../../../../src/entities/itemCollection/services/itemCollectionRepository/core/itemCollection.repository.ts), ItemRepository.findNotDeletedByIds. [Сервис](../../../../src/endpoints/collection/services/collectionService/core/collection.service.ts), [DTO](../../../../src/endpoints/collection/services/collectionService/dto/updateCollection.body.ts).

<a id="remove"></a>

## DELETE /collections/:collectionId

Скрыть собственную подборку через soft delete. **Пример:** `DELETE /collections/507f1f77bcf86cd799439011`, без тела, access cookie. **Ответ:** 204 без тела.

```mermaid
flowchart TD
    accTitle: Удаление собственной подборки
    accDescr: Проверить доступ, скрыть подборку и вычесть оценки в одной транзакции
    A(["DELETE /collections/:collectionId"]):::http --> B["Проверить доступ и ID"]:::action
    subgraph TX["Транзакция MongoDB"]
        B --> C[("Установить deletedAt своей Collection")]:::data
        C -->|Найдена| T[("Прочитать оценки UserCollection и вычесть их из SiteStats.collectionRatings")]:::data
    end
    C -->|Отсутствует| N(["404"]):::http
    T -->|Commit| D(["204 — подборка скрыта"]):::http
```

Удаление и вычитание суммы и числа оценок выполняются в одной MongoDB-транзакции. Запрос идёт без версии. Чужая, автоматическая, уже удалённая или отсутствующая подборка даёт 404. ItemCollection и UserCollection остаются в MongoDB. Публичные чтения проверяют `deletedAt` и допустимый тип. HTTP ждёт commit.

**Технические подробности:** CollectionController.remove → CollectionService.remove → CollectionRepository.softDeleteByAuthor (ID, автор, `deletedAt = null`, допустимый тип). [Контроллер](../../../../src/endpoints/collection/controllers/collectionController/core/collection.controller.ts), [сервис](../../../../src/endpoints/collection/services/collectionService/core/collection.service.ts), [репозиторий](../../../../src/entities/collection/services/collectionRepository/core/collection.repository.ts).

<a id="reaction"></a>

## PATCH /collections/:collectionId/user

Принимает одно или несколько полей `isFavorite`, `isFollowed`, `rating`, `isHidden`. Тело `{"isFollowed":true}` включает отслеживание независимо от избранного, `{"isFollowed":false}` выключает. Пропущенные поля сохраняются, `rating: null` снимает оценку. Пустое тело отклоняется с 400. Автор не может поставить своей подборке оценку. Успех — 204 без тела.

```mermaid
flowchart TD
    A["Проверить access и тело"] --> B["Проверить подборку и право оценки"]
    subgraph TX["Транзакция MongoDB"]
        B --> C["Сохранить переданные поля и получить прежние значения"]
        C -->|Оценка изменилась| S[("Применить дельту к SiteStats.collectionRatings")]:::data
        C -->|Оценка прежняя или пропущена| P>"Опубликовать изменившиеся реакции"]:::event
        S --> P
        P --> E[("Записать историю в подписчике")]:::data
    end
    E -->|Commit| D["204 · без тела"]
```

<a id="reset-reaction"></a>

## DELETE /collections/:collectionId/user

Сбрасывает реакцию текущего пользователя. Например, `DELETE /collections/507f1f77bcf86cd799439011/user` с access-cookie возвращает 204 без тела. Для доступной подборки повтор возвращает 204. Удалённая или отсутствующая подборка даёт 404.

```mermaid
flowchart TD
    accTitle: Сброс личной реакции на подборку
    accDescr: В одной транзакции удалить реакцию, вычесть оценку и записать изменения в историю
    A(["DELETE /collections/:collectionId/user"]):::http --> B["Проверить ID и доступ"]:::action
    subgraph TX["Транзакция MongoDB"]
        B --> C[("Проверить доступность Collection")]:::data
        C -->|Доступна| U[("Удалить UserCollection по пользователю и подборке")]:::data
        U -->|Снята оценка| S[("Вычесть её из SiteStats.collectionRatings")]:::data
        S --> P>"Опубликовать изменившиеся реакции"]:::event
        U -->|Другие изменения| P
        P --> H[("Записать историю в подписчике")]:::data
    end
    C -->|Отсутствует| N(["404 — подборка не найдена"]):::http
    H -->|Commit| R(["204 — без тела"]):::http
    U -->|Commit без новых событий| R
```

При чтении личные флаги равны `false`, оценка — `null`. Следующее чтение общей сводки вычисляет сглаженный рейтинг, число оценок и избранного по оставшимся реакциям и актуальному среднему по всем доступным подборкам. Состав и версия подборки сохраняются, а прогресс по-прежнему вычисляется из записей произведений. Скрытие не создаёт события истории.

**Технические подробности.** [Контроллер](../../../../src/endpoints/collection/controllers/collectionUserController/core/collectionUser.controller.ts) · [Сервис](../../../../src/endpoints/collection/services/collectionUserService/core/collectionUser.service.ts) · [Репозиторий реакций](../../../../src/entities/userCollection/services/userCollectionRepository/core/userCollection.repository.ts)

<a id="poster"></a>

## PUT /collections/:collectionId/poster

Автор передаёт одно изображение в multipart-поле file. Сервер обрабатывает его в WebP и сохраняет по ключу collections/<collectionId>/poster/<uuid>.webp. Успех — 204 без тела. POST /collections принимает JSON без media.

```mermaid
flowchart TD
    accTitle: Замена постера подборки
    accDescr: Сохранить новый постер с проверкой версии подборки и поставить очистку прежних объектов в очередь
    A(["PUT /collections/:collectionId/poster"]):::http --> B["Проверить сессию, авторство и multipart"]:::action
    B --> C["Обработать изображение"]:::action
    C --> D[/"Записать WebP в S3"/]:::external
    D --> E[("Заменить постер с проверкой версии")]:::data
    E -->|Сбой записи или конфликт| F[/"Попытаться удалить новый объект из S3"/]:::external
    E --> P>"Опубликовать collectionUpdated"]:::event
    P --> U[("Записать историю в подписчике в той же транзакции")]:::data
    U -->|Commit| G>"Опубликовать изменение постера"]:::event
    G --> H[("Поставить очистку прежних ключей в BullMQ")]:::data
    H -->|Поставлено| R(["204 — без тела"]):::http
    H -.-> J[/"В фоне удалить прежние объекты из S3"/]:::external
    H -->|Сбой очереди| K[/"Попытаться удалить объекты напрямую"/]:::external
    K --> R
```

После загрузки сервис повторно читает подборку и сохраняет новый постер, только если её версия с момента чтения совпадает. При конфликте API возвращает 409, а интерцептор пытается удалить новый файл. После коммита подписчик получает прежние постеры из использованной версии и новый ключ. Для очистки подходят прежние ключи и ссылки в формате `collections/<collectionId>/poster/<uuid>.webp` этой подборки. Текущий ключ пропускается. Действуют [общие правила фоновой очистки](account.md#put-avatar), включая прямую попытку при сбое очереди.

**Технические подробности.** [CollectionController](../../../../src/endpoints/collection/controllers/collectionController/core/collection.controller.ts) · [CollectionService](../../../../src/endpoints/collection/services/collectionService/core/collection.service.ts) · [CollectionPosterEventsService](../../../../src/endpoints/collection/services/collectionPosterEventsService/core/collectionPosterEvents.service.ts) · [CollectionPosterCleanupService](../../../../src/endpoints/collection/services/collectionPosterCleanupService/core/collectionPosterCleanup.service.ts) · [Обработка изображений](../../../../agents/storage.md)
