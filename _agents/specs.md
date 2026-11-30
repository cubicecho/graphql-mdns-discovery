# SPECS — @cubicecho/graphql-mdns-discovery

How a GraphQL API tells the LAN it exists, and how a client (Symphony first) finds it. It is the
counterpart of `@cubicecho/mcp-discovery`, built on the same `@cubicecho/discovery-core`, and it must run
beside it in one app without conflict.

## What the standards say (as of 2026-11)

We know of no standard for advertising a GraphQL endpoint: no well-known URI and no media type for a
descriptor. The GraphQL-over-HTTP spec covers requests and responses only. Whether `_graphql._tcp` is in
IANA's service-name registry hasn't been checked; it is an open question below. So the document, the media type, the TXT layout and the service type are all ours. They
follow the same rules as mcp-discovery: public documents, no credentials, loose parsing, versioned layouts.

## Locked decisions (2026-11-27)

1. **Own document, own path.** `/.well-known/graphql-services.json`, media type
   `application/vnd.cubicecho.graphql-services+json`. Never an entry in mcp-discovery's AI Catalog: two
   packages writing one document would have to coordinate, and that is where they would conflict.
2. **Entries inline.** One fetch per host. The services list holds the whole entry; there is no per-service
   card URL.
3. **One entry at a time.** The envelope is validated, then each service separately, so one bad entry is a
   failure in `failures`, not a failed document (mcp-discovery's decision 7).
4. **Headers without values.** `headers[]` names what a client must supply (`isRequired`, `isSecret`).
   `graphqlServiceConnection` lists them as `requiredHeaders`.
5. **Names are reverse-DNS with one slash** plus the host's slug (`hostSlug`), as for MCP cards, so two
   machines running the same app don't merge in a watcher keyed by name.
6. **`_graphql._tcp`** with TXT `txtvers`, `path`, `doc`, `tls`. mDNS says where, the document says what.
7. **Built on discovery-core.** One mDNS responder per process shared with mcp-discovery, the same serving
   and fetch rules, and the same error classes re-exported.
8. **Distinct export names** (`advertiseGraphql`, `watchGraphqlServices`, `graphqlDiscoveryMiddleware`…),
   so one module can import both packages without aliasing.

## Coexistence with mcp-discovery

Checked by `tests/coexistence.test.ts`:

| Surface | How a conflict is avoided |
| --- | --- |
| DNS-SD | Different types. The same instance name on both is legal, and each watcher filters by type |
| TXT | One record per service, each with its own `txtvers` |
| mDNS socket | One reference-counted responder (discovery-core). A stop withdraws only its own service and puts the shared host records back |
| HTTP | Disjoint paths. Each middleware answers its own paths and passes everything else on |
| Exports | No shared names except the core re-exports, which are the same objects |
| Peer deps | The same `zod` and `bonjour-service` ranges as mcp-discovery, so one copy of each |

## Open questions

- Is `graphql` registered (or claimed) in IANA's service-name registry? If someone else's layout uses it,
  `parseGraphqlTxtRecord` already falls back to defaults, but a rename would be cheap before 1.0.

## Symphony integration (next)

- `server/upstreams/discovered.ts`: `watchGraphqlServices` behind a setting. Found services are kept in
  memory, keyed `<instance>/<service name>`.
- GraphQL: a `discoveredUpstreams` query (key, name, url, required headers; state new / linked / needs a
  token / offline) and an `addDiscoveredUpstream(key, headers)` mutation. The mutation creates a normal
  upstream (`AddUpstreamInput`) and records `discovered: { key, serviceName }`, so a URL change updates it.
- Nothing is added automatically. A service that needs a token shows as "found, needs a token".
- Loop prevention: skip Symphony's own instance name, and skip services whose `_meta` has
  `io.github.cubicecho.symphony/role`, in case Symphony advertises its unified API.
- UI: an "On your network" list in the upstream dialog.

## Work list

- [x] Document schema, builders, connection resolution
- [x] `graphqlDiscoveryMiddleware`, `graphqlServicesHandler`
- [x] `discoverGraphql`, `discoverGraphqlDocument` (per-entry failures)
- [x] `./mdns`: TXT layout, `advertiseGraphql`, `createGraphqlAdvertiser`, `watchGraphqlHosts`,
      `findGraphqlHosts`, `watchGraphqlServices`, `createGraphqlServiceTracker`
- [x] Coexistence tests: HTTP (both mount orders) and live LAN (one process, one name, stop either one)
- [ ] Publish order: discovery-core 0.1.0, then mcp-discovery's `feat/discovery-core` (0.4.0), then this
      package's 0.1.0 (first publish manual, then `npm trust`). Generate `package-lock.json` once the first
      two are on npm. CI's `npm ci` needs it.
- [ ] GitHub repo `cubicecho/graphql-mdns-discovery`
- [ ] Symphony integration (above)
- [ ] Try it on the LAN: an app with graphql-mcp advertises both, and Symphony lists the GraphQL one
