# Agent feedback

- When adding or renaming an agent-documentation Markdown file, use lower camelCase for its basename and preserve fixed names such as AGENTS.md. Check the resulting filenames and update incoming links to match their exact spelling.
- When adding API guards, use the public helpers under `src/shared/functions/checks` where their semantics fit. Use `isNil` when both `null` and `undefined` are absent, and `isEmptyString` when whitespace-only strings are empty.
- Define TanStack Query keys for all entities in [QUERY_KEYS](../src/entities/shared/static/QUERY_KEYS.ts). Group entries by entity and import from this registry in hooks and cache operations.
- Give object parameters a name in function signatures and destructure their needed properties inside the function body, including when only one property is used.
- In web collection types, define fixed string values as literal unions in separate `T*.ts` files. Match the allowed values in the corresponding API schema.
