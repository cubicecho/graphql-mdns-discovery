# AGENTS.md

`@cubicecho/graphql-mdns-discovery`: advertise and discover GraphQL APIs, through a public document at
`/.well-known/graphql-services.json` and `_graphql._tcp` over mDNS.

## Commands

| | |
| --- | --- |
| `npm ci` | install |
| `npm run check` | `check:biome` (writes fixes), then `check:types` |
| `npm test` | vitest, one pass |
| `npm run coverage` | the same, with a coverage summary |
| `npm run build` | emits `dist/` |
| `npm run llms` | writes `llms.txt` from `_agents/docs/` and the exports' doc comments (gitignored; `prepack` runs it) |
| `npm run docs:check` | checks the agent docs; run `npm run llms` first so its links are followed |

Node >= 22, ESM, `zod` and the optional `bonjour-service` as peer dependencies. Built on
`@cubicecho/discovery-core`.

**Read [`_agents/specs.md`](_agents/specs.md) before changing behaviour.** It has the locked decisions, the
coexistence table and the work list.

The generic rules (TypeScript, Biome, doc comments, commits and releases) are in the `cubicecho_typescript`
skill, the code rules are in the `coding-standards` skill, and the docs rules are in the
`agent-docs-standards` skill. The tooling is the same as mcp-discovery's.

## Layout

| Path | Holds |
| --- | --- |
| `src/core` | facts every other folder shares |
| `src/document` | the services document |
| `src/serve` | answering the document's path |
| `src/client` | reading a host's document |
| `src/mdns` | advertising and finding hosts and APIs on a LAN |
| `tests` | one folder per `src` folder, and the coexistence test |
| `_agents/docs` | the docs for agents using the package; they ship with it |

Two entry points, the only files that re-export: `src/index.ts` (`.`) and `src/mdns.ts` (`./mdns`).

`tests/coexistence.test.ts` runs against `@cubicecho/mcp-discovery`; its LAN part, like any real-multicast
test, is skipped when `CI=true`.

## Always

- Run `npm run check` and `npm test` before committing, and `npm run llms && npm run docs:check` after a docs
  change.
- Update `_agents/docs/` with an API change, in the same pull request. Snippets there and in the README are
  complete and must compile.
- **Make every object schema loose.** Readers keep unknown fields.
- **Send every fetch through core's `fetchJson`**, so it is bounded.
- Put generic behaviour (serving, fetching, the responder, the tracker) in discovery-core, not here.

## Ask first

- A new dependency or entry point, or a breaking change to an export.
- A change to a locked decision in `_agents/specs.md` (the document's path, its media type, the TXT layout, the
  service type).

## Never

- **Touch mcp-discovery's ground:** not `_mcp._tcp`, not `/.well-known/ai-catalog.json`, not `*/server-card`,
  and no export name it uses except the shared core re-exports.
- **Decide here what is public.** The middleware serves whatever the host passes in.
- Import `mdns/` or `@cubicecho/discovery-core/mdns` from anything reachable from `src/index.ts`.
- Commit `llms.txt` or `_agents/docs/exports/`, or edit the version or `CHANGELOG.md` by hand (semantic-release
  writes those).
