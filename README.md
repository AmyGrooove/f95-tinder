# Bisky

- [Документация проекта](apps/api/public/docs/readme.md) — реализация API, продуктовые требования, планы и исследования
- [Контекст разработки API](apps/api/agents/index.md) и [веб-приложения](apps/web/agents/index.md) — точки входа в код

При запущенном API база знаний доступна по пути `/knowledge/` с настроенной Basic-аутентификацией.

## Локальная разработка

Для локальной разработки нужны Node.js 24.15+ в ветке 24.x или Node.js 26+, pnpm 12.23.0 для веб-приложения и Docker Desktop в режиме Linux-контейнеров. При первом запуске скопируйте `apps/api/.env.example` в `apps/api/.env`, а `apps/web/.env.example` в `apps/web/.env`. Установите зависимости из корня репозитория.

```powershell
pnpm --dir apps/api install
pnpm --dir apps/web install
```

Запустите Docker Desktop и поднимите локальные сервисы.

```powershell
pnpm dev:docker
```

Эта команда запускает MongoDB, Redis, Meilisearch и Garage, затем настраивает бакет `bisky`. MongoDB автоматически инициализирует одноузловой replica set `rs0` для транзакций. Если `apps/api/.env` уже содержит локальный `MONGO_URL`, добавьте к нему параметры `replicaSet=rs0&directConnection=true` по образцу `apps/api/.env.example`.

Дальше в двух терминалах из корня запустите dev-серверы:

```powershell
pnpm dev:api
pnpm dev:web
```

Web доступен на [localhost:3001](http://localhost:3001), Swagger — на [localhost:3000/docs](http://localhost:3000/docs), а публичные объекты Garage — на `http://bisky.localhost:3902`. Для входа в [локальную базу знаний](http://localhost:3000/knowledge/) используйте значения `KNOWLEDGE_USERNAME` и `KNOWLEDGE_PASSWORD` из `apps/api/.env`. В этом же файле задаются настройки Resend.

Чтобы собрать веб-приложение для production, выполните `pnpm build` из корня репозитория.

Для остановки инфраструктуры выполните `docker compose stop` из корня. Данные хранятся в именованных томах Docker.
