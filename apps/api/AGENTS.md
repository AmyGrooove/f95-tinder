# API agent context

This package is `bisky-back`, a NestJS application using Fastify, TypeScript and ESM. Start at [the capability map](agents/index.md), then inspect the linked production code for your task.

## Current scope

- [Bootstrap](src/main.ts) and [AppModule](src/app/app.module.ts) compose the HTTP API, Swagger, the protected knowledge base and the infrastructure modules.
- MongoDB is the source of record. Catalogue and user records reference the shared Item entity by ObjectId. Read [data access](agents/dataAccess.md) for repositories and [endpoint context](agents/endpoints.md) for HTTP use cases and library invariants. Product requirements live in the [project foundations](public/docs/product/foundations/readme.md) and [MVP scope](public/docs/product/mvpScope.md).
- Account and other protected operations verify cookie JWTs and active owned sessions at their application boundary. Read [security](agents/security.md) before changing authentication, cookies or roles.

## Working boundaries

- The project is in development. Schema and contract changes do not require data migrations, backfills or legacy-format compatibility by default. Do not propose or implement them as mandatory follow-up work unless the user explicitly requests preserving or transferring specific existing data. Historical migration notes elsewhere are conditional, not current requirements. This does not authorize database deletion or resets. See [development and migration policy](public/docs/readme.md#стадия-разработки-и-миграции).
- Write API descriptions and similar short text values (Swagger summaries, parameter/property/response descriptions and dictionary messages) without a trailing period.
- Adding a new HTTP endpoint requires the user's explicit agreement on the proposed operations and their contracts before implementation. First discuss the purpose, method/path, request/response data, access, errors and loading/pagination boundaries where relevant. Until agreement, limit endpoint work to read-only investigation and proposals: do not add production code, DTOs or module wiring, or document a proposed route as implemented. Agreement on individual data rules or a general request to work on a page does not approve endpoint creation. A direct implementation request naming an endpoint and its agreed contract is sufficient authorization; do not request the same approval again.
- Preserve unrelated changes and existing contracts. Do not commit unless requested.
- Read current production sources before relying on this map; it documents implementation, not a proposed architecture.
- Do not inspect, run or change tests or Storybook without explicit authorization. Do not expose environment secrets.
- Use existing infrastructure services before adding another client or mechanism. Import the owning module where its providers are needed.
- Run package commands from `apps/api`. Available scripts are listed in [package.json](package.json); `type-check` is static verification, while `lint:fix` and `format` mutate files broadly.
- Before editing, check [agent feedback](agents/agentFeedback.md) for notes about the affected area. When a user correction can help on future tasks, check existing project and skill guidance, then capture or update the reusable clarification there.
- Update affected context when its documented contracts change. Maintain the endpoint catalog and affected request-flow diagrams together with endpoint and shared background-handler changes; see [diagram maintenance](agents/endpoints.md#request-flow-diagrams). Keep detailed facts in the routed topics.
