# API capability map

Use these routes to find the existing entrypoint in `apps/api`, then inspect its current implementation.

| Read when changing                                                              | Context                                         |
| ------------------------------------------------------------------------------- | ----------------------------------------------- |
| HTTP use cases, library mutations, collections, search or request-flow diagrams | [Endpoint routes](endpoints.md)                 |
| Recommendation ranking, manual preferences, feed cursors or model training      | [Recommendations](endpoints.md#recommendations) |
| Bootstrap, provider wiring, configuration, CORS, health or tooling              | [Runtime and configuration](runtime.md)         |
| Entity schemas, MongoDB repositories, pagination, cache or search indexing      | [Data access](dataAccess.md)                    |
| JWTs, cookie sessions, account credentials, roles or throttling                 | [Security](security.md)                         |
| Worker registration, queue status, retries, cancellation or mail                | [Jobs and mail](jobsAndMail.md)                 |
| S3 objects, bucket initialization or multipart image uploads                    | [Storage and images](storage.md)                |
| Logs, HTTP errors or shared request context                                     | [Observability](observability.md)               |
| Agent guidance or a reusable correction in the affected area                    | [Agent feedback](agentFeedback.md)              |

[AppModule](../src/app/app.module.ts) owns application composition. Product HTTP use cases, application event handlers and cron jobs live in the relevant slice under [src/endpoints](../src/endpoints). Import the owning entity or infrastructure module when a consumer needs one of its providers. Use [product documentation](../public/docs/product/readme.md) for requirements and the [entity inventory](../public/docs/api/entities.md) for fields and relationships.
