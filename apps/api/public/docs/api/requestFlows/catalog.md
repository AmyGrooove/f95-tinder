# Каталог и поиск

<a id="home-feed"></a>

## QUERY /home/feed

Отправь JSON-объект с `Content-Type: application/json`. Для ленты без фильтра используй `{}`. Access cookie необязательна. Ответ `200` содержит `dailyFeedDate` в формате `YYYY-MM-DD`, `libraryContinueStatus` и массив `blocks` в порядке показа. День начинается в 03:00 по `Europe/Moscow`. Заголовки ответа — `Cache-Control: no-store` и `Accept-Query: application/json`.

Необязательный объект `types` использует те же значения и правила, что [фильтр типов в библиотеке](userItems.md#user-library). Условия `allOf`, `anyOf` и `noneOf` применяются одновременно к одному типу произведения. При отсутствии поля или при `"types": {}` учитываются все типы. Значение `null`, массив вместо объекта, неизвестные поля и параметры строки запроса дают `400`.

`{"types":{"allOf":["movie"],"anyOf":["movie","game"],"noneOf":["series"]}}` допускает фильмы. Если в `noneOf` указать `movie`, совпадений не будет.

При действующей access cookie, активной сессии и существующем пользователе поле `libraryContinueStatus` содержит первый подходящий статус в порядке `inProgress → onHold → planned` или `"none"`. Учитываются записи пользователя с существующим неудалённым произведением подходящего типа. Для гостя, в том числе с недействительной cookie, поле равно `null`. Фильтр применяется к статусу библиотеки, а блоки ленты выбираются по общим правилам дня.

```json
{
  "dailyFeedDate": "2026-11-19",
  "libraryContinueStatus": "onHold",
  "blocks": [
    {
      "type": "fact",
      "factId": "673ca2e4bf12d94201000001",
      "text": { "ru": "У фильма есть два монтажа", "en": null },
      "author": {
        "userId": "673ca2e4bf12d94201000003",
        "displayName": "Киноклуб",
        "avatarUrl": null
      }
    },
    { "type": "collection", "collectionId": "673ca2e4bf12d94201000002" }
  ]
}
```

```mermaid
flowchart TD
    accTitle: Подготовка и чтение дневной ленты
    accDescr: Запрос определяет статус личной библиотеки и читает общий список блоков. Крон подготавливает общий список.
    A(["QUERY /home/feed"]):::http --> G{"Лимит запросов"}:::action
    G -->|Превышен| L(["429"]):::http
    G -->|Допущен| Q["Проверить JSON и фильтр типов"]:::action
    Q -->|Ошибка| W(["400"]):::http
    Q -->|Тело принято| T{"Access JWT действителен?"}:::action
    Q -->|Тело принято| B["Вычислить дату дня ленты"]:::action
    T -->|Нет| N["Статус null"]:::action
    T -->|Да| J[("Прочитать User и активную UserSession")]:::data
    J --> K{"Пользователь и сессия найдены?"}:::action
    K -->|Нет| N
    K -->|Да| O{"Какие типы проходят фильтр?"}:::action
    O -->|Ни одного| ST["Статус none"]:::action
    O -->|Есть допустимые типы| LS[("Найти первый статус UserItem среди видимых Item")]:::data
    LS -->|Совпадений нет| ST
    LS -->|Есть совпадение| A1["Выбрать найденный статус"]:::action
    C["Крон в 03:00 по Москве"]:::action --> B
    B --> D[("Прочитать ключ дня в Redis")]:::data
    D -->|Ключ существует| S{"Кто читает список?"}:::action
    D -->|Ключа нет| E[("Выбрать ID фактов и непустых коллекций в MongoDB")]:::data
    E --> F["Собрать список в порядке показа"]:::action
    F --> H[("Записать список в Redis только при отсутствии ключа")]:::data
    H -->|Ключ создан или возвращён сохранённый список| S
    S -->|Крон| Z["Завершить подготовку"]:::action
    S -->|Запрос| I{"Есть выбранные факты?"}:::action
    I -->|Да| P[("Пакетно прочитать факты")]:::data
    P --> U{"Есть ID авторов?"}:::action
    U -->|Да| V[("Пакетно прочитать авторов")]:::data
    I -->|Нет| M["Собрать ответ в дневном порядке"]:::action
    U -->|Нет| M
    V --> M
    N --> M
    ST --> M
    A1 --> M
    M --> R(["200 с лентой и статусом библиотеки"]):::http
    D -->|Сбой| X["Для запроса вернуть 500, для крона записать ошибку"]:::action
    E -->|Сбой| X
    H -->|Сбой| X
    P -->|Сбой| Y(["500"]):::http
    V -->|Сбой| Y
    J -->|Сбой| Y
    LS -->|Сбой| Y
```

Порядок полного набора — факт → 3 коллекции → факт → 6 коллекций → факт → 6 коллекций. Недостающие позиции пропускаются. У блока `fact` идентификатор передаётся в поле `factId`, у блока `collection` — в поле `collectionId`. Идентификаторы представлены строками Mongo ObjectId в нижнем регистре и уникальны в пределах своего типа и дня. Теговые подборки сайта участвуют, пока у них есть хотя бы один неудалённый Item в существующей группе.

Первый запрос после пропущенного запуска формирует список текущего дня. Redis хранит пары `{type, id}` 24 часа под ключом `home:feed:v2:<date>` в пространстве имён приложения. Параллельные запуски используют первый сохранённый список, включая пустой массив. Потеря ключа допускает повторную генерацию в тот же день. Сбой чтения или подготовки возвращает запросу `500`, а ошибка крона записывается в лог. При превышении лимита ответ `429` включает `Retry-After`. Ошибки используют общий объект `error` с полями `code`, `message`, `details` и `requestId`.

У каждого возвращённого факта есть `text` с ключами `ru` и `en`. Если перевода нет, его значение равно `null`. Поле `author` равно `null`, когда автор не указан или пользователь отсутствует. В остальных случаях оно содержит `userId`, `displayName` и публичный `avatarUrl` или `null` для отсутствующего аватара. Недоступные факты пропускаются с сохранением порядка остальных блоков. Пагинации нет.

Главная хранит массив до обновления страницы и показывает факты из него. Состав коллекции догружается по `collectionId`. Если чтение состава вернуло `404` либо коллекция скрылась или осталась без видимых Item, главная пропускает её.

[HomeController](../../../../src/endpoints/home/controllers/homeController/core/home.controller.ts) · [HomeFeedService](../../../../src/endpoints/home/services/homeFeedService/core/homeFeed.service.ts) · [UserItemRepository](../../../../src/entities/userItem/services/userItemRepository/core/userItem.repository.ts) · [CacheService](../../../../src/infrastructure/cache/services/cacheService/core/cache.service.ts)

<a id="recommendations"></a>

## QUERY /item/recommendations

Запрос для вошедшего пользователя. Параметров пути и строки запроса нет. Нужны cookie `__Host-accessToken`, `Content-Type: application/json` и JSON-объект. Тело `{}` запрашивает первые 20 рекомендаций вне библиотеки.

| Поле       | Правила                                                                                                                                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `cursor`   | Строка длиной 1–256 символов. Без неё формируется новый список                                                                                                                                               |
| `types`    | По 1–7 уникальных значений на условие. Доступны `movie`, `series`, `animatedMovie`, `animatedSeries`, `animeSeries`, `animeMovie`, `game`. Без поля или с `{}` разрешены все типы                            |
| `statuses` | По 1–6 уникальных значений на условие. Доступны `outside`, `planned`, `inProgress`, `onHold`, `completed`, `dropped`. Без поля действует `{"anyOf":["outside"]}`. Пустой объект разрешает все шесть значений |
| `tags`     | По 1–100 строковых ObjectId на условие, уникальных без учёта регистра. Без поля или с `{}` фильтрация по тегам не применяется                                                                                |

Все поля необязательны. Явный `null` и неизвестные поля дают `400`. Объекты фильтров принимают массивы `allOf`, `anyOf` и `noneOf`. Переданные условия действуют одновременно. Условия `types` и `statuses` проверяются по единственному типу и статусу произведения. Для `tags` используется набор назначенных тегов, а отсутствующий в справочнике тег считается неназначенным. Идентификаторы тегов берутся из `items[].tagId` ответа [QUERY /tags](#tags).

На главной включённый переключатель личных фильтров передаётся через `statuses: {"noneOf":["completed","dropped"]}`, выключенный — через `statuses: {}`. При любом значении исключаются `blocked`, действующие `skipped`, удалённые произведения, глобальные запреты и запреты для страны сессии. Просроченный `skipped` считается `outside`. Гость блок рекомендаций не запрашивает.

Запрос без курсора собирает список по актуальным записям пользователя и его [ручным весам тегов](#recommendation-preferences-get). Восстановление после `410` с фильтром `statuses: {"anyOf":["outside"]}` описано в [интеграции Пика](../pages/pick.md#получение-кандидатов).

```http
QUERY /item/recommendations HTTP/1.1
Host: api.example.com
Cookie: __Host-accessToken=<JWT>
Content-Type: application/json

{"types":{"anyOf":["movie","series"]},"statuses":{"noneOf":["completed","dropped"]}}
```

```json
{
  "items": [
    {
      "itemId": "655f2ab09e1c427b40f604a1",
      "type": "movie",
      "title": { "ru": "После дождя", "en": null },
      "posterUrl": null,
      "ratingAverage": 8.2,
      "viewer": { "status": "planned", "rating": null }
    }
  ],
  "nextCursor": null
}
```

Ответ `200` отправляется с `Cache-Control: no-store` и `Accept-Query: application/json`. Все поля примера обязательны. `itemId` — ObjectId произведения в виде строки. `title.ru` и `title.en` — строки или `null`. В `posterUrl` возвращается URL первого постера, для которого удалось разрешить URL, в порядке хранения, или `null`. Поле `ratingAverage` вычисляется по [формуле общего рейтинга](../readme.md#item-rating) для каждой страницы. Оценки `ratingAverage` и `viewer.rating` находятся в диапазоне 1–10 и допускают `null`. Личная оценка целая. `viewer.status` содержит один из пяти библиотечных статусов или `null` для `outside`.

Сервер читает порции по 20 позиций. Для продолжения передайте `nextCursor` в поле `cursor` с теми же фильтрами. Снимок ID хранится в Redis 10 минут без продления, курсор привязан к пользователю, стране и условиям. Каждая порция перечитывает актуальные карточки и применяет фильтры к фиксированному отрезку списка. Даже при пустом массиве `items` курсор может указывать на следующую порцию. Конец выдачи определяется по `nextCursor: null`.

```mermaid
flowchart TD
    accTitle: Прочитать страницу рекомендаций
    accDescr: Проверить сессию, сформировать или продолжить снимок и перечитать доступные карточки
    A(["QUERY /item/recommendations"]):::http --> B["Проверить JSON и действующую сессию"]:::action
    B -->|Неверный запрос или сессия| C(["400 или 401"]):::http
    B --> D{"Есть курсор?"}:::action
    D -->|Да| E["Проверить курсор"]:::action
    E -->|Невалиден| F(["400"]):::http
    E --> G[("Прочитать снимок — Redis")]:::data
    G -->|Снимок отсутствует| H(["410 — HTTP_410"]):::http
    D -->|Нет| R[("Прочитать среднее сайта")]:::data
    R --> I["Подготовить персональные кандидаты и прочитать ручные веса"]:::action
    I --> T[("Найти популярные и новые Item одной агрегацией на тип")]:::data
    T --> P["При наличии настроек получить совпадения тегов и скорректировать порядок"]:::action
    P --> U["Смешать списки кандидатов"]:::action
    U --> J[("Проверить доступность и прочитать карточки — MongoDB")]:::data
    G -->|Снимок найден| J
    J --> S{"Это продолжение с непустой страницей?"}:::action
    S -->|Да| V[("Прочитать текущее среднее сайта")]:::data
    S -->|Нет| W["Вычислить рейтинг для каждой карточки страницы"]:::action
    V --> W
    W --> K{"Первая страница?"}:::action
    K -->|Да| L[("Сохранить снимок на 10 минут — Redis")]:::data
    L --> M(["200 — items, nextCursor"]):::http
    K -->|Нет| M
```

**Ошибки.** `400 BAD_REQUEST` — ошибка тела, фильтра или курсора. `401 UNAUTHORIZED` — недействительная авторизация, сессия или отсутствующий пользователь. `410 HTTP_410` — снимок отсутствует, начать заново без курсора. Действуют также `403 FORBIDDEN` для CSRF, `413 HTTP_413` и `415 HTTP_415` для ошибок формата тела, `429 TOO_MANY_REQUESTS` с `Retry-After` и `500 INTERNAL_ERROR` при необработанном сбое. Ошибки имеют форму `{error: {code, message, details, requestId}}`. При ошибке валидации DTO `details` содержит `{errors: string[]}`, в остальных описанных случаях — `null`.

[Контроллер](../../../../src/endpoints/recommendations/controllers/recommendationsController/core/recommendations.controller.ts) · [Сервис ленты](../../../../src/endpoints/recommendations/services/recommendationFeedService/core/recommendationFeed.service.ts) · [ItemRepository](../../../../src/entities/item/services/itemRepository/core/item.repository.ts)

<a id="recommendation-preferences-get"></a>

## GET /item/recommendations/preferences

Запрос читает ручные настройки владельца действующей сессии из cookie `__Host-accessToken`. Параметров и тела нет. Ответ `200` с `Cache-Control: no-store` содержит массив всех ненулевых настроек по возрастанию `tagId`. Если настроек нет, вернётся `[]`.

```json
[{ "tagId": "507f1f77bcf86cd799439011", "weight": 0.65 }]
```

```mermaid
flowchart TD
    accTitle: Прочитать ручные веса тегов
    accDescr: Проверить сессию и вернуть сохранённые приоритеты тегов владельца
    A(["GET /item/recommendations/preferences"]):::http --> B["Проверить cookie, действующую сессию и пользователя"]:::action
    B -->|Сессия недействительна| C(["401"]):::http
    B --> D[("Прочитать ручные веса пользователя — MongoDB")]:::data
    D --> E(["200 — массив весов"]):::http
```

Применяются `401 UNAUTHORIZED`, `429 TOO_MANY_REQUESTS` и `500 INTERNAL_ERROR` в общей форме ошибок.

<a id="recommendation-preferences-patch"></a>

## PATCH /item/recommendations/preferences

Передайте действующий access-cookie и JSON-массив из 1–50 изменений. Каждый `tagId` — строковый ObjectId, уникальный в запросе без учёта регистра. `weight` — число от −1 до 1 включительно. Ноль удаляет настройку, в том числе для уже удалённого тега. Для ненулевого веса тег должен существовать и входить в [группу ручных предпочтений](../../todos/recommendations/manualTagPreferences.md). В профиле разрешено до 50 ненулевых весов.

```json
[
  { "tagId": "507f1f77bcf86cd799439011", "weight": -0.5 },
  { "tagId": "507f1f77bcf86cd799439012", "weight": 0 }
]
```

Запрос меняет только перечисленные теги одной атомарной записью. Неверное изменение отклоняет запрос целиком. Ответ `200` возвращает все текущие ненулевые веса в формате GET и с `Cache-Control: no-store`. Сохранённые веса используются при следующем запросе рекомендаций без курсора. Уже выданные курсоры продолжают читать свой снимок до истечения TTL.

```mermaid
flowchart TD
    accTitle: Изменить ручные веса тегов
    accDescr: Проверить сессию и допустимость тегов, применить изменения одним обновлением пользователя
    A(["PATCH /item/recommendations/preferences"]):::http --> B["Проверить запрос, CSRF, cookie и сессию"]:::action
    B -->|Неверный запрос или сессия| C(["400, 401 или 403"]):::http
    B --> D[("Проверить теги ненулевых весов — MongoDB")]:::data
    D --> E[("Атомарно изменить указанные веса в пределах лимита — MongoDB")]:::data
    D -->|Недопустимый тег| F(["400"]):::http
    E -->|Превышен лимит| F
    E --> G(["200 — массив весов"]):::http
```

Применяются `400 BAD_REQUEST` для ошибок тела, тегов и лимита, `401 UNAUTHORIZED`, `403 FORBIDDEN` для CSRF, `413 HTTP_413`, `415 HTTP_415`, `429 TOO_MANY_REQUESTS` и `500 INTERNAL_ERROR` в общей форме ошибок. Сброс отсутствующего веса считается успешным.

[Контроллер предпочтений](../../../../src/endpoints/recommendations/controllers/recommendationPreferencesController/core/recommendationPreferences.controller.ts) · [Сервис предпочтений](../../../../src/endpoints/recommendations/services/recommendationPreferencesService/core/recommendationPreferences.service.ts)

<a id="item"></a>

## GET /item/:itemId

Публичное чтение карточки произведения по ObjectId из 24 шестнадцатеричных символов. Тела запроса и параметров строки запроса нет. Cookie `__Host-accessToken` можно передать для получения личной записи. Все успешные ответы содержат `Cache-Control: no-store`.

```http
GET /item/655f2ab09e1c427b40f604a1 HTTP/1.1
Host: api.example.com
Accept: application/json
```

```json
{
  "type": "game",
  "title": { "ru": "После дождя", "en": null },
  "description": { "ru": null, "en": null },
  "aliases": [],
  "media": {
    "posterUrls": ["https://example.com/poster.webp"],
    "screenshotUrls": ["https://example.com/frame.webp"],
    "trailerUrls": ["https://example.com/trailer.mp4"]
  },
  "tags": [
    {
      "tagId": "655f2ab09e1c427b40f604a2",
      "key": "releaseStatusReleased",
      "group": "releaseStatus",
      "name": { "ru": "Вышло", "en": "Released" }
    }
  ],
  "relations": [
    {
      "itemId": "655f2ab09e1c427b40f604a3",
      "type": "game",
      "title": { "ru": "До дождя", "en": null },
      "posterUrl": null,
      "role": {
        "roleId": "655f2ab09e1c427b40f604a4",
        "key": "prequel",
        "name": { "ru": "Приквел", "en": "Prequel" }
      }
    }
  ],
  "summary": {
    "ratingAverage": null,
    "ratingsCount": 0,
    "favoritesCount": 0,
    "statusCounts": {
      "planned": 0,
      "inProgress": 0,
      "onHold": 0,
      "completed": 0,
      "dropped": 0
    }
  },
  "releaseDate": "2026-11-20T00:00:00.000Z",
  "ageRestriction": "18++",
  "details": {
    "movie": null,
    "series": null,
    "game": { "mainStoryDuration": 480, "fullCompletionDuration": null }
  }
}
```

При действующей access-cookie карточка содержит поле `viewer`. Пример значения поля:

```json
{
  "userItemId": "655f2ab09e1c427b40f604a2",
  "status": "inProgress",
  "rating": null,
  "isFavorite": true,
  "note": null,
  "attempts": [
    {
      "attemptId": "655f2ab09e1c427b40f604a3",
      "isCompleted": false,
      "progress": 30,
      "unit": "minute",
      "startedAt": null,
      "completedAt": null
    }
  ]
}
```

Без актуальной записи, в том числе при истёкшем пропуске, возвращается `viewer: null`. У гостя поля `viewer` нет. Форматы попыток и правила редактирования описаны в [контракте библиотеки](../contracts/librarySpec.md#личная-запись-по-id-произведения).

```mermaid
flowchart TD
    accTitle: Прочитать карточку произведения
    accDescr: Проверить лимит и ID, прочитать Item, его статистику, прямые теги и связи, а при переданной cookie проверить сессию и прочитать личную запись
    A(["GET /item/:itemId"]):::http --> B["Проверить лимит запросов"]:::action
    B -->|Лимит превышен| C(["429 — Retry-After"]):::http
    B --> D["Проверить и преобразовать ObjectId"]:::action
    D -->|Неверный ID| E(["400"]):::http
    D --> F[("Прочитать неудалённый Item — MongoDB")]:::data
    F -->|Документ отсутствует| G(["404"]):::http
    F -->|Документ найден| H[("Прочитать TagItem и Tag — MongoDB")]:::data
    F -->|Документ найден| I[("Прочитать ItemRelation, связанные Item и Relation — MongoDB")]:::data
    F -->|Документ найден| L[("Прочитать ItemStats и среднее сайта — MongoDB")]:::data
    F -->|Документ найден| V{"Передана access-cookie?"}:::decision
    V -->|Нет| J["Собрать карточку после завершения всех чтений"]:::action
    V -->|Да| S[("Проверить JWT и прочитать UserSession и User")]:::data
    S -->|Сессия недействительна| U(["401"]):::http
    S -->|Сессия действует| P[("Прочитать актуальный UserItem владельца — MongoDB")]:::data
    P -->|Найден, viewer с попытками| J
    P -->|Отсутствует, viewer равен null| J
    H --> J
    J --> O(["200 — Cache-Control: no-store"]):::http
    I --> J
    L --> R["Вычислить общий рейтинг"]:::action
    R --> J
    B -->|Сбой Redis| K(["500"]):::http
    F -->|Сбой MongoDB| K
    H -->|Сбой MongoDB| K
    I -->|Сбой MongoDB| K
    L -->|Сбой MongoDB| K
    S -->|Сбой MongoDB| K
    P -->|Сбой MongoDB| K
```

Ответ содержит все поля [контракта ITEM-01](../../todos/catalog/itemDetails.md). Поле `summary.ratingAverage` вычисляется по [формуле общего рейтинга](../readme.md#item-rating). В `media` всегда присутствуют массивы `posterUrls`, `screenshotUrls` и `trailerUrls` со строками URL в порядке хранения внутри каждого типа. В элементе `relations[]` поле `posterUrl` содержит URL первого доступного постера в порядке хранения или `null`. Связи читаются в обе стороны. Имя роли берётся со стороны связанного произведения и подставляется отдельно для каждого языка.

**Ошибки.** `400 BAD_REQUEST` — неверный `itemId`, `401 UNAUTHORIZED` — недействительная access-cookie или сессия, `404 NOT_FOUND` — произведение отсутствует или удалено, `429 TOO_MANY_REQUESTS` — превышен общий лимит запросов, `500 INTERNAL_ERROR` — необработанный сбой. `Retry-After` при `429` указывает время ожидания в секундах. Ошибки используют общий формат `{error: {code, message, details, requestId}}`.

[Контроллер](../../../../src/endpoints/item/controllers/itemController/core/item.controller.ts) · [Сервис](../../../../src/endpoints/item/services/itemService/core/item.service.ts) · [Сервис библиотеки](../../../../src/endpoints/userItem/services/userItemService/core/userItem.service.ts)

<a id="fact"></a>

## GET /facts/random

Публичный маршрут для [страницы настроек](../pages/settings.md). Каждый запрос заново выбирает один случайный факт из MongoDB. Последовательные запросы могут вернуть один и тот же факт. Запрос не требует авторизации, параметров или тела. Ответы `200` и `404` содержат `Cache-Control: no-store`.

```http
GET /facts/random HTTP/1.1
Host: api.example.com
Accept: application/json
```

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{"factId":"655f2ab09e1c427b40f604a1","text":{"ru":"Первый показ прошёл в Париже","en":null},"author":{"userId":"655f2ab09e1c427b40f604a2","username":"orbitfan","displayName":"Анна","avatarUrl":"https://cdn.example.com/avatars/anna.webp"}}
```

В ответе обязательны `factId` в нижнем регистре, объект `text` с обоими ключами `ru` и `en` и поле `author`. Каждый перевод имеет тип `string | null`. Объект автора содержит `userId` в нижнем регистре, строки `username` и `displayName` и публичный URL в `avatarUrl` или `null`, если аватар отсутствует. Если у факта нет ссылки на автора или пользователь по ней не найден, `author` равен `null`.

```mermaid
flowchart TD
    accTitle: Получить случайный факт
    accDescr: Проверить лимит, выбрать случайный факт и при наличии ссылки найти пользователя для публичных данных автора
    A(["GET /facts/random"]):::http --> B["Проверить лимит запросов"]:::action
    B -->|Лимит превышен| C(["429 — Retry-After"]):::http
    B -->|Запрос разрешён| F[("Выбрать случайный Fact — MongoDB")]:::data
    F -->|Нет доступных фактов| G(["404"]):::http
    F -->|Факт без ссылки на автора| H(["200 — FactResponseDto"]):::http
    F -->|Есть ссылка на автора| J[("Прочитать User по _id — MongoDB")]:::data
    J -->|Пользователь отсутствует| H
    J -->|Пользователь найден| K["Подготовить публичные данные автора"]:::action
    K --> H
    B -->|Сбой Redis| I(["500"]):::http
    F -->|Сбой MongoDB| I
    J -->|Сбой MongoDB| I
```

**Ошибки.** `404 NOT_FOUND` — нет доступных фактов, `429 TOO_MANY_REQUESTS` — сработало общее ограничение 100 запросов за 60 секунд на маршрут и ключ IP, `500 INTERNAL_ERROR` — необработанный сбой. При `429` заголовок `Retry-After` содержит время ожидания в секундах. Для этих ошибок `details` равен `null`.

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Факт не найден",
    "details": null,
    "requestId": "req-17"
  }
}
```

Блок `fact` дневной ленты уже содержит текст и данные автора.

**Исходники:** [FactController](../../../../src/endpoints/fact/controllers/factController/core/fact.controller.ts), [FactService](../../../../src/endpoints/fact/services/factService/core/fact.service.ts), [FactRepository](../../../../src/entities/fact/services/factRepository/core/fact.repository.ts).

<a id="tags"></a>

## QUERY /tags

Публичный запрос с JSON-телом. Первую страницу жанров и поджанров можно запросить как `{"groups":[{"anyOf":["genre","subgenre"]}]}`. Сервер возвращает до 30 тегов на страницу.

```mermaid
flowchart TD
    accTitle: Поиск тегов и обновление словаря
    accDescr: Запрос читает индекс Meilisearch. Отдельная еженедельная задача обновляет индекс из MongoDB.
    A["QUERY /tags"]:::http --> B["Проверить тело, нормализовать условия и проверить курсор"]:::action
    B -->|Некорректные данные| C["400"]:::http
    B -->|Разные значения в allOf| D["200 · пустая порция"]:::http
    B -->|Запрос к индексу| E["Проверить готовность и запросить теги со всеми условиями"]:::action
    E --> F[("Meilisearch · site_tags")]:::external
    E -->|Индекс недоступен| G["503"]:::http
    E -->|Порция тегов| H["200 · items с tagId и nextCursor"]:::http
    I["Запуск приложения или понедельник"]:::action -.-> J[["Задача синхронизации тегов"]]:::job
    J --> K[("MongoDB · Tag")]:::data
    J -->|Обновить и удалить устаревшие теги| F
```

Отметка успешной синхронизации записывается после обновления индекса и удаления отсутствующих тегов. Запросы читают текущую версию индекса. Подробности фильтров и пагинации приведены в [контракте справочника](../contracts/searchSpec.md#tags).

[TagController](../../../../src/endpoints/tag/controllers/tagController/core/tag.controller.ts) · [TagSearchService](../../../../src/endpoints/tag/services/tagSearchService/core/tagSearch.service.ts) · [SyncTagSearchJobHandler](../../../../src/endpoints/tag/services/syncTagSearchJobHandler/core/syncTagSearchJob.handler.ts)

[← Все эндпоинты](../endpoints.md) · [Обозначения схем](readme.md)

Поисковый запрос публичный. Сервер проверяет переданную access-cookie. Без неё запрос гостевой. Общие ограничения HTTP перечислены в [каталоге](../endpoints.md#common). Поисковый запрос не меняет MongoDB, не публикует события и не ставит задачи. Схемы сверены с production-кодом, а не с трассировкой запущенного API.

<a id="search"></a>

## QUERY /search

Найти произведения, пользователей и коллекции, применить фильтры каталога или получить новинки и популярное на главной.

Пример тела запроса — `{"search":"космос","sorting":{"sort":"rating","direction":"desc"}}`. Ответ `200` содержит массивы `items`, `collections`, `users` и `nextCursor` (строка или `null`). При этой сортировке `users` пуст. Заголовки `Cache-Control: no-store` и `Accept-Query: application/json`.

Корневые `sorting` и `entities` вместе определяют активные группы. В текстовом поиске произведений участвуют основные и альтернативные названия. [Матрица сортировок](../contracts/searchSpec.md#сортировка).

Карточки содержат `itemId`, `collectionId` или `userId` в зависимости от группы. `items[].posterUrl` и `collections[].posterUrl` содержат URL первого доступного постера в порядке хранения или `null`. У пользователя и автора коллекции URL аватара возвращается в `avatarUrl`, а ID — в `userId`. [Пример ответа](../contracts/searchSpec.md#search-response).

```mermaid
flowchart TD
    accTitle: Общий поиск по сайту
    accDescr: Проверить запрос, зрителя и курсор, найти публичные совпадения и дополнить карточки отобранной порции
    A(["QUERY /search + JSON"]):::http --> B["Проверить тело, фильтры и сортировку"]:::action
    B -->|Не прошли проверку| Bad(["400"]):::http
    B --> M["Пересечь entities с поддержкой выбранной сортировки"]:::action
    M --> V{"Передана access-cookie?"}:::action
    V -->|Да| S[("Проверить JWT, прочитать UserSession и User")]:::data
    S -->|Сессия недействительна| U(["401"]):::http
    S -->|Зритель установлен| K["Проверить курсор"]:::action
    V -->|Нет| K
    K -->|Курсор недействителен| Bad
    K --> C{"Есть активные группы?"}:::action
    C -->|Нет| J(["200 — пустые массивы, nextCursor = null"]):::http
    C -->|Да| D[("Прочитать отметку синхронизации — Redis")]:::data
    D --> E{"Индекс подготовлен?"}:::action
    E -->|Нет| F(["503 — поиск пока недоступен"]):::http
    E -->|Да| G[/"Применить фильтры и сортировку в Meilisearch, получить ID и рейтинги коллекций для сортировки rating"/]:::external
    G --> H[("Прочитать актуальные публичные карточки — MongoDB")]:::data
    H --> P["Отобрать порции в порядке совпадений"]:::action
    P --> T[("Пакетно прочитать статистику, авторов и актуальные UserItem зрителя для отобранных карточек")]:::data
    T --> I(["200 — три массива и nextCursor"]):::http
    G -->|Сбой поиска| F
    H -->|Сбой чтения| F
    T -->|Сбой чтения| F
```

**Проверки и данные.** Тело — JSON-объект с известными полями. Необязательный `search` содержит 1–200 символов после обрезки пробелов. Главная выбирает только Item через `entities` и опускает текст. На страницу возвращается до 10 карточек на группу. Курсор хранит позиции групп и привязан к публичным условиям. Для карточек произведений сервер возвращает `viewer` со статусом и личной оценкой или `null`. При сортировке коллекций по рейтингу отображаются рейтинг и число голосов из той же записи индекса. Для новинок фиксируется время первой страницы. Обратная релевантность ранжирует совпадения после пакетного прохода индекса.

**Границы и ошибки.** Глубина ограничена 10 000 кандидатами на группу. Для новинок и рейтинга Item без текста до выбора страницы проверяются до 200 кандидатов на группу. Короткая или пустая порция может иметь курсор продолжения. Ошибки `400` относятся к телу, фильтрам и курсору, `401` — к недействительным учётным данным, `503` — к готовности индекса или сбою Redis, Meilisearch либо MongoDB. Действуют общие `403` и `429`.

<details>
<summary>Технические подробности и исходники</summary>

[SearchController.search](../../../../src/endpoints/search/controllers/searchController/core/search.controller.ts) → [SearchBodyInterceptor](../../../../src/endpoints/search/services/searchBodyInterceptor/core/searchBody.interceptor.ts) и [DTO](../../../../src/endpoints/search/services/siteSearchService/dto/search.body.ts) → [SiteSearchService.search/readGroupPage](../../../../src/endpoints/search/services/siteSearchService/core/siteSearch.service.ts). Сервис переиспользует [AuthService](../../../../src/endpoints/auth/services/authService/core/auth.service.ts), CacheService, CursorService, [SearchService.search/iterateMatches](../../../../src/infrastructure/search/services/searchService/core/search.service.ts) и репозитории сущностей. Индексы `site_items`, `site_users`, `site_collections`. Отметка готовности `siteSearch:checkpoint:v8`. [Подробный контракт](../contracts/searchSpec.md#search).

</details>

<a id="search-sync"></a>

## Независимый фон: синхронизация поиска

Этот процесс обеспечивает данные для QUERY /search, но не является продолжением конкретного HTTP-запроса. При старте приложения и каждые пять минут планировщик ожидает добавления `search.synchronize` в очередь с дедупликацией. Ошибка постановки логируется; HTTP-ответа у планировщика нет.

```mermaid
flowchart TD
    accTitle: Как обновляется поисковый индекс
    accDescr: Планировщик ставит задачу, воркер читает MongoDB, обновляет Meilisearch и только после успеха сохраняет отметку готовности в Redis
    A["Старт приложения или каждые 5 минут"]:::action --> Q{{"Добавить search.synchronize"}}:::queue
    Q -.-> J[["Джоба синхронизации поиска"]]:::job
    J --> B[("Прочитать Item, теги, ItemStats, User, Collection, оценки UserCollection и отдельные средние SiteStats")]:::data
    B --> C[/"Обновить индексы и удалить устаревшие ID — Meilisearch"/]:::external
    C --> D[("Сохранить отметку успешной синхронизации — Redis")]:::data
```

Item индексируется полным проходом с пересчётом рейтингового балла по единому среднему произведений на задачу. В том же проходе индексируются дата новинки, год выхода и теги по группам. Для Collection полный проход пакетно обновляет сглаженный рейтинг и число оценок по отдельному среднему коллекций. Реакции могут меняться независимо от `Collection.updatedAt`. Записи User после первого полного прохода выбираются по `updatedAt` с перекрытием в минуту. Воркер настраивает индексы и удаляет записи, которых больше нет в MongoDB. Начальная готовность появляется после успешного обхода всех трёх источников. При последующих сбоях прежняя отметка может оставаться, а индекс — частично обновлённым. MongoDB не изменяется, событий нет.

**Исходники:** [SearchSyncSchedulerService.enqueue](../../../../src/endpoints/search/services/searchSyncSchedulerService/core/searchSyncScheduler.service.ts), [SYNC_SEARCH_JOB](../../../../src/endpoints/search/static/SYNC_SEARCH_JOB.ts), [SyncSearchJobHandler.handle/synchronize/createSources](../../../../src/endpoints/search/services/syncSearchJobHandler/core/syncSearchJob.handler.ts), [ItemRepository.readSearchIndexBatch](../../../../src/entities/item/services/itemRepository/core/item.repository.ts).
