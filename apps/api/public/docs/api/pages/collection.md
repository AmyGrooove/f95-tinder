# Просмотр коллекции: покрытие API

[Индекс покрытия](readme.md) · [Требования страницы](../../product/pages/collection.md) · [Контракт коллекций](../contracts/collectionsSpec.md)

## Реализовано

| Маршрут                                  | Покрытие                                                                                |
| ---------------------------------------- | --------------------------------------------------------------------------------------- |
| `GET /collections/:collectionId`         | Метаданные, блоки, статистика и личная реакция с прогрессом при действующей сессии      |
| `QUERY /collections/:collectionId/items` | Курсорная подгрузка по 20 Item с фильтром по типам, сортировкой и режимами grouped/flat |
| `PATCH /collections/:collectionId/user`  | Изменение своей реакции                                                                 |
| `DELETE /collections/:collectionId/user` | Сброс своей реакции                                                                     |
| `PUT /collections/:collectionId/poster`  | Загрузка обложки автором                                                                |
| `DELETE /collections/:collectionId`      | Мягкое удаление автором; операция редактора также доступна отсюда                       |

Код: [CollectionReadController](../../../../src/endpoints/collection/controllers/collectionReadController/core/collectionRead.controller.ts), [CollectionContentService](../../../../src/endpoints/collection/services/collectionContentService/core/collectionContent.service.ts), [CollectionService](../../../../src/endpoints/collection/services/collectionService/core/collection.service.ts), [CollectionUserService](../../../../src/endpoints/collection/services/collectionUserService/core/collectionUser.service.ts).

Для обложки в шапке страница использует `posterUrl` из `GET /collections/:collectionId`. Если доступного постера нет, поле равно `null`.

Страница берёт ID подборки из маршрута и выводит общие показатели из `summary`. При наличии `viewer` она показывает личную реакцию и использует `viewer.progress` и `summary.itemCount` для полосы прогресса.

Публичное чтение состава возвращает карточки Item с `posterUrl`, заметкой включения и общим рейтингом. При наличии актуальной записи зрителя `viewer` содержит статус и личную оценку. Свою запись с заметкой и попытками можно прочитать в поле `viewer` ответа [GET /item/:itemId](../requestFlows/catalog.md#item).

По умолчанию состав возвращается группами в авторском порядке. ID группы позволяет склеить её порции. Для подгрузки передаётся `nextCursor` предыдущего ответа. При изменении версии подборки или условий выдачи чтение начинают заново. Скрытие подборки сохраняет возможность прямого открытия страницы.

## Дальнейшая работа

[Задачи и вопросы](../../todos/pages/collectionPages.md#collection)

В детальном ответе `isSiteCollection` отмечает подборки без ссылки на автора. `author=null` бывает у подборок сайта и при отсутствии записи указанного автора. Если запись есть, ссылка на профиль использует `author.username`. Административные операции выходят за рамки страницы.

## Результаты проверок

25 октября 2026 года для предыдущего контракта локально прошли 38 unit- и 126 HTTP-интеграционных тестов подборок на одноразовых MongoDB 8.0.17 и Redis 8.2.3. Текущие расширения контракта этими результатами не покрыты.
