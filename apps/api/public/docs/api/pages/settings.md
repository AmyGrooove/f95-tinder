# Настройки и формы доступа: покрытие API

[Индекс покрытия](readme.md) · [Требования настроек](../../product/pages/settings.md) · [Общие формы](../../product/pages/shared.md#формы-входа-и-служебные-состояния)

## Реализовано

Маршруты ниже покрывают настройки и общие формы входа, регистрации и восстановления.

| Маршрут                                                          | Действие                                              |
| ---------------------------------------------------------------- | ----------------------------------------------------- |
| [`GET /facts/random`](../requestFlows/catalog.md#fact)           | Получить случайный факт для страницы                  |
| `GET /account/whoami`                                            | Профиль и данные текущей сессии                       |
| `PUT /account/avatar`                                            | Загрузить или заменить аватар                         |
| `DELETE /account/avatar`                                         | Удалить аватар                                        |
| `PATCH /account/displayName`                                     | Отображаемое имя                                      |
| `PATCH /account/username`                                        | Логин                                                 |
| [`PATCH /account/settings`](../requestFlows/account.md#settings) | Язык интерфейса в разделе «Аккаунт»                   |
| `POST /account/credentialSetup`                                  | Запрос первоначальной установки email и пароля        |
| `PATCH /account/credentialSetup`                                 | Подтверждение установки email и пароля кодом письма   |
| `POST /account/emailChange`                                      | Запрос смены email                                    |
| [`GET /jobs/:jobId`](../requestFlows/jobs.md#job-status)         | Статус письма по идентификатору из заголовка `Job-Id` |
| `PATCH /account/emailChange`                                     | Подтверждение смены email                             |
| `PATCH /account/password`                                        | Смена пароля с текущим паролем                        |
| `PATCH /account/accessCode`                                      | Перевыпуск секретного кода                            |
| `GET /auth/sessions`                                             | Список активных сессий, userAgent, даты, isCurrent    |
| `DELETE /auth/session/others`                                    | Завершение остальных сессий                           |
| `DELETE /auth/session/:sessionId`                                | Завершение выбранной сессии                           |
| `PATCH /auth/session/refresh`                                    | Обновление токенов текущей сессии                     |
| `POST /auth/register`                                            | Регистрация и открытие сессии                         |
| `POST /auth/login/code`                                          | Вход по секретному коду до настройки пароля           |
| `POST /auth/login/password`                                      | Вход по логину и паролю                               |
| `POST /auth/logout`                                              | Выход из текущей сессии                               |
| `POST /auth/password/reset`                                      | Запрос восстановления по email                        |
| `PATCH /auth/password/reset`                                     | Подтверждение восстановления и новый пароль           |

Точки проверки: [account controllers](../../../../src/endpoints/account/controllers), [account services](../../../../src/endpoints/account/services), [auth controllers](../../../../src/endpoints/auth/controllers), [auth services](../../../../src/endpoints/auth/services). Подробные правила подтверждений и завершения сессий — в [действующем контракте](../contracts/accountAndAuthSpec.md).

`GET /account/whoami` возвращает данные профиля, включая `user.avatarUrl` и `user.language`. Чтение подтверждённого email для экрана настроек пока не покрыто API. Регистрация отвечает `201 { username, accessCode }`, перевыпуск — `200 { accessCode }`. Эти ответы передают новый секретный код один раз. В списке сессий текущую можно выделить через `isCurrent`, а устройство и браузер определить по `userAgent`.

## Дальнейшая работа

[Задачи и вопросы](../../todos/pages/accountAndLibrary.md#settings)

Сохранение отображаемого имени и логина выполняется отдельными маршрутами. Повтор пароля, предпросмотр и предупреждение о несохранённом относятся к клиенту. OAuth, удаление аккаунта и уведомления выходят за рамки описанной страницы.
