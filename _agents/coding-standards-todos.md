# Coding standards ledger

Findings from the `coding-standards` review of this package. IDs are stable: don't renumber when items are
removed. Nothing here changes the public API or behaviour.

## Summary

| ID | Kind | What it does | Buys | Needs | Status |
|---|---|---|---|---|---|
| R1 | Refactor [readability] | The middleware's early return tests `isOtherRequest`, not `isDocument === false` | P20, and the same name as mcp-discovery | — | done |
| R2 | Refactor [readability] | `requiredHeaders` keeps a header on `isRequired`, not `isRequired === true` | P20: a positive check is the name alone | — | done |
| R3 | Refactor [readability] | `discoverGraphqlDocument` walks the entries with `for…of` and `continue` | P13: a block-body `forEach` whose `return` meant `continue` | — | done |
| R4 | Refactor [reuse] | One `serviceEntrySource` builds the `<source> services[i]` label | Two copies become one | — | done |
| R5 | Refactor [readability] | `failedServiceNames` names its "has a name" check | P1 | — | done |
| R6 | Refactor [consistency] | `advertiseGraphql` destructures every option it reads | One way to read the options | — | done |
| D1 | Docs | The package's module comment is four sentences | P19 | — | done |
| D2 | Docs | Defaults are stated once: `tls` gets `@defaultValue`, a `@returns` stops repeating `/graphql` | docs-comments, "Default values" | — | done |
| D3 | Docs | Each length limit has its own block with its unit; `version`, `subscriptions` and `headers` are documented | P4 | — | done |
| T1 | Test [consistency] | Tests use `GraphqlMethod`, `SubscriptionProtocol` and `GRAPHQL_SERVICES_SPEC_VERSION` | P16 in tests | — | done |
| T2 | Test [readability] | The failure-limit test builds its readings from `MDNS_DEFAULTS.entryFailureLimit` | Tests read the group, not its number | — | done |
| T3 | Test [consistency] | Test helpers have full doc blocks and return types | docs-comments, P18 | — | done |
| T4 | Test [readability] | Test conditions are named, and no `&&` or ternary runs a side effect | P1, P15 | — | done |

## Conventions

- Failures throw with a teaching message (P3); the error classes are discovery-core's.
- Facts several modules share are in `src/core/consts.ts`. The package has no tunables of its own: fetch,
  serve and mDNS settings are discovery-core's groups.

## Refactoring

### R1 [readability] — P20 in `src/serve/graphql-discovery-middleware.ts`

### R2 [readability] — P20 in `graphqlServiceConnection`

### R3 [readability] — P13 in `src/client/discover.ts`

### R4 [reuse] — `serviceEntrySource` in `src/document/graphql-services.ts`

Used by `parseGraphqlServicesDocument` and `discoverGraphqlDocument`. Not exported from the package.

### R5 [readability] — P1 in `src/mdns/watch-services.ts`

### R6 [consistency] — `src/mdns/advertise.ts`

## Docs

### D1 — `src/index.ts`: six sentences down to four

### D2 — `src/mdns/advertise.ts` (`tls`), `src/mdns/txt-record.ts` (`parseGraphqlTxtRecord`)

### D3 — `src/document/graphql-services.ts`; `createGraphqlAdvertiser`'s summary moves its second clause to `@remarks`

## Tests

### T1 — `tests/document`, `tests/serve`, `tests/client`, `tests/mdns/watch-services.test.ts`

### T2 — `tests/mdns/watch-services.test.ts`

### T3 — `tests/helpers.ts` (`startServer`, `deferred`), `serveJson`, `serve`, `app`

### T4 — `tests/helpers.ts` (`isPipeOrClosed`, `close`), `tests/coexistence.test.ts` (`onDown`)

## Not taken

- `_agents/domain-model.md` does not exist yet; building it is a separate modeling task.
- `GraphqlMethod` and `SubscriptionProtocol` have two members, where the skill would use flat constants. Both
  are exported and feed `z.enum`, so changing them is an API change nobody asked for (P27).
- The `as never` in `tests/document/graphql-services.test.ts` is the test's point: it feeds
  `createGraphqlService` a shape TypeScript would refuse, as a JavaScript caller could.
- The service name, title and description limits are part of the document's format, not tunables, so there is
  no `defaults.ts` (P22).
- `coverage` is a top-level script rather than `test:coverage`; CI and AGENTS.md use the name, as mcp-discovery
  does.
