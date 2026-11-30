# Эндпоинты API

Подключённые операции API. Выбери маршрут, чтобы увидеть простую схему, пример запроса, проверки и момент ответа.

<div class="endpoint-overview"><span><strong>48</strong> операций OpenAPI</span><span><strong>2</strong> маршрута служебной страницы</span></div>

<nav class="endpoint-jumps" aria-label="Области API">
<a href="#/api/endpoints?id=auth">Авторизация<span>7</span></a>
<a href="#/api/endpoints?id=account">Настройки<span>16</span></a>
<a href="#/api/endpoints?id=profile">Профиль пользователя<span>3</span></a>
<a href="#/api/endpoints?id=items">Произведения<span>1</span></a>
<a href="#/api/endpoints?id=library">Личная библиотека<span>4</span></a>
<a href="#/api/endpoints?id=collections">Коллекции<span>8</span></a>
<a href="#/api/endpoints?id=home">Главная<span>1</span></a>
<a href="#/api/endpoints?id=catalog">Поиск и подбор<span>5</span></a>
<a href="#/api/endpoints?id=admin">Админка<span>2</span></a>
<a href="#/api/endpoints?id=jobs">Фоновые задачи<span>1</span></a>
<a href="#/api/endpoints?id=service">Служебные маршруты<span>2</span></a>
</nav>

> **Как устроены подробности.** У каждой операции своя схема; общая почтовая задача и синхронизация поиска описаны отдельно рядом с вызывающими их сценариями. [Обозначения и правила схем](requestFlows/readme.md).

<h2 id="auth" class="endpoint-group-title">Авторизация<span>7</span></h2>

<h3>Регистрация</h3>
<div class="endpoint-list" aria-label="Регистрация">
<a class="endpoint-row" href="#/api/requestFlows/auth?id=register"><span class="endpoint-method endpoint-method--post">POST</span><span class="endpoint-main"><code>/auth/register</code><span>Создать аккаунт и открыть сессию</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Вход</h3>
<div class="endpoint-list" aria-label="Вход">
<a class="endpoint-row" href="#/api/requestFlows/auth?id=login"><span class="endpoint-method endpoint-method--post">POST</span><span class="endpoint-main"><code>/auth/login/password</code><span>Войти по логину и паролю</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/auth?id=login-code"><span class="endpoint-method endpoint-method--post">POST</span><span class="endpoint-main"><code>/auth/login/code</code><span>Войти по секретному коду</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Выход</h3>
<div class="endpoint-list" aria-label="Выход">
<a class="endpoint-row" href="#/api/requestFlows/auth?id=logout"><span class="endpoint-method endpoint-method--post">POST</span><span class="endpoint-main"><code>/auth/logout</code><span>Завершить текущую сессию</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Восстановление пароля</h3>
<div class="endpoint-list" aria-label="Восстановление пароля">
<a class="endpoint-row" href="#/api/requestFlows/auth?id=request-password-reset"><span class="endpoint-method endpoint-method--post">POST</span><span class="endpoint-main"><code>/auth/password/reset</code><span>Запросить письмо для сброса пароля</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/auth?id=confirm-password-reset"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/auth/password/reset</code><span>Подтвердить сброс и завершить все сессии</span></span><span class="endpoint-access">Код из письма</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Текущий пользователь</h3>
<div class="endpoint-list" aria-label="Текущий пользователь">
<a class="endpoint-row" href="#/api/requestFlows/account?id=whoami"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/account/whoami</code><span>Узнать текущего пользователя и сессию</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h2 id="account" class="endpoint-group-title">Настройки<span>16</span></h2>

<h3>Профиль</h3>
<div class="endpoint-list" aria-label="Профиль">
<a class="endpoint-row" href="#/api/requestFlows/account?id=put-avatar"><span class="endpoint-method endpoint-method--put">PUT</span><span class="endpoint-main"><code>/account/avatar</code><span>Загрузить или заменить аватар</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/account?id=delete-avatar"><span class="endpoint-method endpoint-method--delete">DELETE</span><span class="endpoint-main"><code>/account/avatar</code><span>Удалить аватар</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/account?id=display-name"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/account/displayName</code><span>Изменить отображаемое имя</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Аккаунт</h3>
<div class="endpoint-list" aria-label="Аккаунт">
<a class="endpoint-row" href="#/api/requestFlows/account?id=settings"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/account/settings</code><span>Изменить язык интерфейса</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Безопасность</h3>
<div class="endpoint-list" aria-label="Безопасность">
<a class="endpoint-row" href="#/api/requestFlows/account?id=username"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/account/username</code><span>Изменить уникальный логин</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/account?id=request-setup"><span class="endpoint-method endpoint-method--post">POST</span><span class="endpoint-main"><code>/account/credentialSetup</code><span>Запросить привязку email и пароля</span></span><span class="endpoint-access">Access + код</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/account?id=confirm-setup"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/account/credentialSetup</code><span>Подтвердить привязку кодом из письма</span></span><span class="endpoint-access">Access + код письма</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/account?id=request-email"><span class="endpoint-method endpoint-method--post">POST</span><span class="endpoint-main"><code>/account/emailChange</code><span>Запросить смену email</span></span><span class="endpoint-access">Access + пароль</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/account?id=confirm-email"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/account/emailChange</code><span>Подтвердить новый email</span></span><span class="endpoint-access">Access + код письма</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/account?id=password"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/account/password</code><span>Сменить пароль и завершить другие сессии</span></span><span class="endpoint-access">Access + пароль</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/auth?id=reissue-code"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/account/accessCode</code><span>Заменить секретный код и завершить другие сессии</span></span><span class="endpoint-access">Access + код</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Сессии</h3>
<div class="endpoint-list" aria-label="Сессии">
<a class="endpoint-row" href="#/api/requestFlows/auth?id=get-sessions"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/auth/sessions</code><span>Посмотреть активные устройства</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/auth?id=delete-session"><span class="endpoint-method endpoint-method--delete">DELETE</span><span class="endpoint-main"><code>/auth/session/:sessionId</code><span>Завершить выбранную сессию</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/auth?id=delete-other-sessions"><span class="endpoint-method endpoint-method--delete">DELETE</span><span class="endpoint-main"><code>/auth/session/others</code><span>Завершить остальные сессии</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/auth?id=refresh-session"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/auth/session/refresh</code><span>Обновить пару токенов</span></span><span class="endpoint-access">Refresh</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Случайный факт</h3>
<div class="endpoint-list" aria-label="Случайный факт">
<a class="endpoint-row" href="#/api/requestFlows/catalog?id=fact"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/facts/random</code><span>Получить случайный факт для настроек</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h2 id="profile" class="endpoint-group-title">Профиль пользователя<span>3</span></h2>

<h3>Основное</h3>
<div class="endpoint-list" aria-label="Основное">
<a class="endpoint-row" href="#/api/requestFlows/userItems?id=user-profile"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/users/:userId</code><span>Прочитать публичный профиль и сводку библиотеки</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Библиотека</h3>
<div class="endpoint-list" aria-label="Библиотека">
<a class="endpoint-row" href="#/api/requestFlows/userItems?id=user-library"><span class="endpoint-method endpoint-method--query">QUERY</span><span class="endpoint-main"><code>/users/:userId/library/items</code><span>Прочитать библиотеку с прогрессом владельца, статусом и оценкой зрителя</span></span><span class="endpoint-access">Опциональный Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>История</h3>
<div class="endpoint-list" aria-label="История">
<a class="endpoint-row" href="#/api/requestFlows/profile?id=profile-history"><span class="endpoint-method endpoint-method--query">QUERY</span><span class="endpoint-main"><code>/users/:userId/activity</code><span>Прочитать последние действия и историю профиля</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h2 id="items" class="endpoint-group-title">Произведения<span>1</span></h2>

<h3>Страница произведения</h3>
<div class="endpoint-list" aria-label="Страница произведения">
<a class="endpoint-row" href="#/api/requestFlows/catalog?id=item"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/item/:itemId</code><span>Прочитать карточку произведения и личную запись при действующей сессии</span></span><span class="endpoint-access">Опциональный Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h2 id="library" class="endpoint-group-title">Личная библиотека<span>4</span></h2>

<h3>Запись произведения</h3>
<div class="endpoint-list" aria-label="Запись произведения">
<a class="endpoint-row" href="#/api/requestFlows/userItems?id=update"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/item/:itemId/user</code><span>Создать личную запись или сохранить переданные поля</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/userItems?id=remove"><span class="endpoint-method endpoint-method--delete">DELETE</span><span class="endpoint-main"><code>/item/:itemId/user</code><span>Удалить запись вместе с попытками</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Попытки</h3>
<div class="endpoint-list" aria-label="Попытки">
<a class="endpoint-row" href="#/api/requestFlows/userItems?id=create-attempt"><span class="endpoint-method endpoint-method--post">POST</span><span class="endpoint-main"><code>/item/:itemId/user/attempts</code><span>Добавить попытку просмотра или прохождения</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/userItems?id=update-attempt"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/item/:itemId/user/attempts/:attemptId</code><span>Обновить прогресс и даты попытки</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h2 id="collections" class="endpoint-group-title">Коллекции<span>8</span></h2>

<h3>Страница коллекции</h3>
<div class="endpoint-list" aria-label="Страница коллекции">
<a class="endpoint-row" href="#/api/requestFlows/collections?id=get"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/collections/:collectionId</code><span>Открыть подборку с локализованным текстом или получить оба перевода в режиме редактора</span></span><span class="endpoint-access">Опциональный Access, редактор — автор</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/collections?id=remove"><span class="endpoint-method endpoint-method--delete">DELETE</span><span class="endpoint-main"><code>/collections/:collectionId</code><span>Скрыть подборку и исключить её оценки из общей статистики</span></span><span class="endpoint-access">Автор</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Состав коллекции</h3>
<div class="endpoint-list" aria-label="Состав коллекции">
<a class="endpoint-row" href="#/api/requestFlows/collections?id=items"><span class="endpoint-method endpoint-method--query">QUERY</span><span class="endpoint-main"><code>/collections/:collectionId/items</code><span>Прочитать до 20 карточек с общим рейтингом, сортировкой и фильтрами по типам и личным статусам</span></span><span class="endpoint-access">Опциональный Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Редактор коллекции</h3>
<div class="endpoint-list" aria-label="Редактор коллекции">
<a class="endpoint-row" href="#/api/requestFlows/collections?id=create"><span class="endpoint-method endpoint-method--post">POST</span><span class="endpoint-main"><code>/collections</code><span>Создать подборку и её состав, получить collectionId</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/collections?id=update"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/collections/:collectionId</code><span>Изменить метаданные, блоки и состав</span></span><span class="endpoint-access">Автор</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/collections?id=poster"><span class="endpoint-method endpoint-method--post">PUT</span><span class="endpoint-main"><code>/collections/:collectionId/poster</code><span>Загрузить обложку</span></span><span class="endpoint-access">Автор</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Реакции</h3>
<div class="endpoint-list" aria-label="Реакции">
<a class="endpoint-row" href="#/api/requestFlows/collections?id=reaction"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/collections/:collectionId/user</code><span>Изменить личную реакцию</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/collections?id=reset-reaction"><span class="endpoint-method endpoint-method--delete">DELETE</span><span class="endpoint-main"><code>/collections/:collectionId/user</code><span>Сбросить личную реакцию</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h2 id="home" class="endpoint-group-title">Главная<span>1</span></h2>

<h3>Лента</h3>
<div class="endpoint-list" aria-label="Лента">
<a class="endpoint-row" href="#/api/requestFlows/catalog?id=home-feed"><span class="endpoint-method endpoint-method--query">QUERY</span><span class="endpoint-main"><code>/home/feed</code><span>Получить дневную ленту и статус продолжения из библиотеки</span></span><span class="endpoint-access">Опциональный Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h2 id="catalog" class="endpoint-group-title">Поиск и подбор<span>5</span></h2>

<h3>Поисковая выдача</h3>
<div class="endpoint-list" aria-label="Поисковая выдача">
<a class="endpoint-row" href="#/api/requestFlows/catalog?id=search"><span class="endpoint-method endpoint-method--query">QUERY</span><span class="endpoint-main"><code>/search</code><span>Публичный поиск с фильтрами и сортировкой, до 10 карточек на группу</span></span><span class="endpoint-access">Опциональный Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Теги</h3>
<div class="endpoint-list" aria-label="Теги">
<a class="endpoint-row" href="#/api/requestFlows/catalog?id=tags"><span class="endpoint-method endpoint-method--query">QUERY</span><span class="endpoint-main"><code>/tags</code><span>Найти теги для фильтров каталога</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h3>Персональные рекомендации</h3>
<div class="endpoint-list" aria-label="Персональные рекомендации">
<a class="endpoint-row" href="#/api/requestFlows/catalog?id=recommendations"><span class="endpoint-method endpoint-method--query">QUERY</span><span class="endpoint-main"><code>/item/recommendations</code><span>Прочитать страницу персональных рекомендаций с общим рейтингом и личными данными в карточках</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/catalog?id=recommendation-preferences-get"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/item/recommendations/preferences</code><span>Прочитать ручные веса тегов текущего пользователя</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/catalog?id=recommendation-preferences-patch"><span class="endpoint-method endpoint-method--patch">PATCH</span><span class="endpoint-main"><code>/item/recommendations/preferences</code><span>Изменить ручные веса отдельных тегов</span></span><span class="endpoint-access">Access</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h2 id="admin" class="endpoint-group-title">Админка<span>2</span></h2>

<h3>Состояние API</h3>
<div class="endpoint-list" aria-label="Состояние API">
<a class="endpoint-row" href="#/api/requestFlows/service?id=health"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/health/ready</code><span>Проверить готовность семи зависимостей</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/service?id=live"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/health/live</code><span>Проверить, что процесс отвечает</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h2 id="jobs" class="endpoint-group-title">Фоновые задачи<span>1</span></h2>

<div class="endpoint-list" aria-label="Фоновые задачи">
<a class="endpoint-row" href="#/api/requestFlows/jobs?id=job-status"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/jobs/:jobId</code><span>Прочитать статус фоновой задачи</span></span><span class="endpoint-access">Access + владелец письма или админ</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<h2 id="service" class="endpoint-group-title">Служебные маршруты<span>2</span></h2>

<div class="endpoint-list" aria-label="Служебные маршруты">
<a class="endpoint-row" href="#/api/requestFlows/service?id=home"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/</code><span>Показать HTML-страницу состояния</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
<a class="endpoint-row" href="#/api/requestFlows/service?id=background"><span class="endpoint-method endpoint-method--get">GET</span><span class="endpoint-main"><code>/background</code><span>Загрузить изображение служебной страницы</span></span><span class="endpoint-access">Публичный</span><span class="endpoint-arrow" aria-hidden="true">↗</span></a>
</div>

<a id="common"></a>

## Общие правила

- **Публичный** — запрос доступен без Bisky cookies. **Опциональный Access** — действующая сессия добавляет данные или фильтры зрителя. При недействительной cookie поиск, чтение произведения, подборки и её состава отвечают 401. Библиотека возвращает карточки владельца с `viewer: null`, а дневная лента возвращает `libraryContinueStatus: null`. **Access** требует cookie `__Host-accessToken`, действующий JWT и принадлежащую пользователю неистёкшую UserSession. Дополнительные проверки User указаны в сценарии. **Refresh** требует cookie `__Host-refreshToken` и сверку сохранённого refresh-хеша. **Автор** требует Access и принадлежность Collection. Knowledge использует собственную Basic-аутентификацию.
- **QUERY — реальный HTTP-метод**, принимающий JSON-тело. Для примера: `curl -X QUERY http://localhost:3000/search -H "Content-Type: application/json" --data '{"search":"космос"}'`. Не заменяй его GET или POST. Примеры используют вымышленные ID/коды и не содержат рабочих секретов.
- Общий ValidationPipe преобразует DTO и запрещает неизвестные поля. Для QUERY и изменяющих запросов действует CSRF-проверка; 403 возможен до сервиса. Для подключённых контроллеров действует общий throttling; 429 не означает выполнение операции. Настройка CORS не равнозначна разрешению CSRF.
- Код 204 означает ответ без тела. Успех постановки в очередь не означает завершения джобы или доставки письма. Схемы описывают код; они не подтверждают доступность БД, очередей и внешних сервисов.

## Границы каталога

Категории и подкатегории 48 операций соответствуют [спецификации OpenAPI](/docs-json). Каталог также включает служебную страницу `GET /` и её изображение `GET /background`. Автоматические HEAD для GET и CORS OPTIONS не считаются самостоятельными продуктовыми операциями.

[Knowledge](/knowledge/) и [Swagger](/docs) — интерфейсы документации со статическими ресурсами; отдельные файлы, vendor chunks и Swagger assets не являются карточками сценариев. Knowledge требует своего Basic Auth.

[Устройство API](readme.md) · [Покрытие продуктовых страниц](pages/readme.md) · [Сущности и связи](entities.md)

**Источники состава:** [AppModule](../../../src/app/app.module.ts), [AuthModule](../../../src/endpoints/auth/auth.module.ts), [AccountModule](../../../src/endpoints/account/account.module.ts), [UserItemEndpointModule](../../../src/endpoints/userItem/userItem.module.ts), [CollectionEndpointModule](../../../src/endpoints/collection/collection.module.ts), [SearchEndpointModule](../../../src/endpoints/search/search.module.ts), [AppController](../../../src/app/controllers/appController/core/app.controller.ts), [HealthModule](../../../src/infrastructure/health/health.module.ts).
