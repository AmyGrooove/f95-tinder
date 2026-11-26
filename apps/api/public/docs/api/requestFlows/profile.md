# Профиль

[← Все эндпоинты](../endpoints.md) · [Аккаунт](account.md) · [Обозначения](readme.md)

<a id="profile-history"></a>

## QUERY /profile/:userId/history

Для блока последних действий отправь `QUERY /profile/507f191e810c19729de860ea/history` с заголовком `Content-Type: application/json` и телом `{"limit":10}`. Маршрут доступен гостям. `userId` — обязательный MongoDB ObjectId целевого профиля. Для следующей страницы передай полученный `nextCursor` в поле `cursor` и сохрани тот же `userId` и `limit`.

```mermaid
flowchart TD
    accTitle: Чтение истории профиля
    accDescr: Проверить запрос, найти целевой профиль и прочитать его события
    A(["QUERY /profile/:userId/history"]):::http --> B["Проверить ObjectId и JSON-тело"]:::action
    B --> C[("Найти целевой профиль в User")]:::data
    C --> D{"Профиль найден?"}
    D -->|Нет| E(["404 — профиль отсутствует"]):::http
    D -->|Да| F["Проверить курсор для профиля и размера страницы"]:::action
    F --> G[("Прочитать события профиля всех типов из UserActivity по createdAt и ID")]:::data
    G --> H[("Прочитать названия и постеры произведений страницы одним запросом")]:::data
    H --> I(["200 — события с карточками и следующий курсор"]):::http
```

Сервер читает все типы событий из `UserActivity` по `userId` из пути. Сейчас модель хранит добавления в библиотеку и изменения статуса, оценки или избранного. Сервер формирует поля ответа для каждого типа. Он сортирует события по `createdAt` и ID по убыванию и читает на одну запись больше лимита. В `item` входят актуальное название и `posterUrl` с URL первого доступного постера или `null`. Отсутствующее или удалённое произведение даёт `item: null`, событие сохраняется в выдаче.

Ответ содержит `items` и `nextCursor`. В каждом элементе `eventId` содержит ObjectId записи `UserActivity`, а `itemId` — ObjectId произведения. Значение `nextCursor: null` означает конец журнала. Заголовки ответа — `Cache-Control: no-store` и `Accept-Query: application/json`. Неверный ObjectId, JSON, параметры строки запроса или курсор дают 400. Общая проверка CSRF может вернуть 403, превышение лимита запросов — 429.

**Технические подробности.** [Контракт](../contracts/librarySpec.md#история-профиля) · [ProfileHistoryController](../../../../src/endpoints/profile/controllers/profileHistoryController/core/profileHistory.controller.ts) · [ProfileHistoryService](../../../../src/endpoints/profile/services/profileHistoryService/core/profileHistory.service.ts) · [UserActivityRepository](../../../../src/entities/userActivity/services/userActivityRepository/core/userActivity.repository.ts)
