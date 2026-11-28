# Фильтры полной рекомендательной выдачи

- [x] Применять правила фильтрации тегов и библиотеки во внутренней выдаче по [плану рекомендаций](implementationPlan.md).
- [x] Передавать `types`, `statuses` и `tags` как верхнеуровневые условия в [QUERY /item/recommendations](../../api/requestFlows/catalog.md#recommendations).

[Внутренняя выдача](../../api/readme.md#recommendations) применяет эти условия к личным кандидатам, популярному, новинкам и карточкам каждой порции. Общий тип описан в [справочнике фильтров](../../api/contracts/paginationAndFilters.md#общие-условия-фильтрации).
