# AGENTS.md

`@cubicecho/graphql-mdns-discovery`: advertise and discover GraphQL APIs, through a public document at
`/.well-known/graphql-services.json` and `_graphql._tcp` over mDNS. Node >= 22, ESM, `zod` and the
optional `bonjour-service` as peer dependencies. Built on `@cubicecho/discovery-core`.

**Read [`SPECS.md`](SPECS.md) first.** It has the locked decisions, the coexistence table and the work list.

The generic rules (TypeScript, Biome, doc comments, commits and releases) are in the
`cubicecho_typescript` skill, and the code rules are in the `coding-standards` skill. The tooling is the
same as mcp-discovery's.

## Commands

| | |
| --- | --- |
| `npm run check` | `check:biome`, then `check:types` |
| `npm test` | vitest, one pass |
| `npm run build` | emits `dist/`, then regenerates `llms.txt` (commit it) |

## Layout

| Folder | The concept | Modules |
| --- | --- | --- |
| `core` | facts every other folder shares | `consts` |
| `document` | the services document | `graphql-services` |
| `serve` | answering the document's path | `graphql-discovery-middleware` |
| `client` | reading a host's document | `discover` |
| `mdns` | advertising and finding hosts and APIs on a LAN | `txt-record` `advertise` `browse` `watch-services` |

Two entry points, the only files that re-export: `src/index.ts` (`.`) and `src/mdns.ts` (`./mdns`).
Nothing reachable from `src/index.ts` may import `mdns/` or `@cubicecho/discovery-core/mdns`. Generic
behaviour (serving, fetching, the responder, the tracker) belongs in discovery-core, not here.

`tests/coexistence.test.ts` runs against `@cubicecho/mcp-discovery`; its LAN part, like any real-multicast
test, is skipped when `CI=true`.

## Invariants

- **Never touch mcp-discovery's ground:** not `_mcp._tcp`, not `/.well-known/ai-catalog.json`, not
  `*/server-card`, and no export name it uses except the shared core re-exports.
- **Every object schema is loose.** Readers keep unknown fields.
- **Nothing here decides what is public.** The middleware serves whatever the host passes in.
- **Every fetch goes through core's `fetchJson`**, so it is bounded.
