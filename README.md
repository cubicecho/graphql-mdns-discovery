# @cubicecho/graphql-mdns-discovery

Advertise and discover GraphQL APIs.

A host lists its GraphQL APIs in a public document at `/.well-known/graphql-services.json`. Each entry
gives the API's endpoint, its subscription transport, where to download its SDL, and the headers a client
must supply (never their values). On a LAN the host also announces itself as a `_graphql._tcp` mDNS
service, so a client such as Symphony finds upstreams without anyone typing in URLs.

It is the GraphQL counterpart of [`@cubicecho/mcp-discovery`](https://github.com/cubicecho/mcp-discovery),
and both are built on [`@cubicecho/discovery-core`](https://github.com/cubicecho/discovery-core). An app
that serves both an MCP endpoint (graphql-mcp) and a GraphQL API can use both packages at once. See
"Using it beside mcp-discovery" below.

```bash
npm install @cubicecho/graphql-mdns-discovery zod
npm install bonjour-service   # only for ./mdns
```

## Quick start: be found on the LAN

```ts
import { hostname } from 'node:os';
import { graphqlDiscoveryMiddleware, hostSlug } from '@cubicecho/graphql-mdns-discovery';
import { advertiseGraphql } from '@cubicecho/graphql-mdns-discovery/mdns';

app.use(
  graphqlDiscoveryMiddleware(() => [
    {
      path: '/graphql', // the default
      service: ({ origin }) => ({
        name: `io.github.cubicecho.ethos.${hostSlug(hostname())}/api`,
        title: 'Ethos',
        version: '2.1.0',
        // endpoint is filled in from `path` and the origin the request reached.
        subscriptions: { url: `${origin}/graphql/ws`, protocol: 'graphql-ws' },
        headers: [{ name: 'Authorization', isRequired: true, isSecret: true }],
        introspection: true,
      }),
    },
  ]),
);
app.listen(3000, '0.0.0.0', async () => {
  const advertisement = await advertiseGraphql({ name: 'Ethos on nas', port: 3000 });
  process.on('SIGTERM', () => advertisement.stop());
});
```

Mount the middleware before any auth guard, since the document is public. Listen on the LAN, not only
on localhost, and advertise after `listen`. `createGraphqlAdvertiser({ isWanted, options, log })` keeps
the announcement in step with a setting that can change at runtime.

## Finding APIs

```ts
import { discoverGraphql } from '@cubicecho/graphql-mdns-discovery';
import { watchGraphqlServices } from '@cubicecho/graphql-mdns-discovery/mdns';

// One host you already know:
const { services, failures } = await discoverGraphql('http://nas.local:3000');

// Everything on the LAN, as it comes and goes:
const watch = await watchGraphqlServices({
  onUp: ({ key, service, connection }) => {
    // connection.url, connection.subscriptions, connection.schemaUrl are absolute;
    // connection.requiredHeaders lists what the user must supply, e.g. ["Authorization"].
  },
  onDown: ({ key }) => {},
});
```

A bad entry lands in `failures` and the rest still come back. Every fetch is bounded in time and size
(`FETCH_DEFAULTS`). The watcher re-reads each host's document every `refreshMs` (5 min). Anything on the LAN
can advertise and the document is unauthenticated, so what to connect to is the watcher's policy. A
process that also advertises sees itself.

## The document

```json
{
  "specVersion": "1.0",
  "services": [
    {
      "name": "io.github.cubicecho.ethos.nas/api",
      "title": "Ethos",
      "version": "2.1.0",
      "endpoint": { "url": "http://192.168.1.20:3000/graphql", "methods": ["POST"] },
      "subscriptions": { "url": "http://192.168.1.20:3000/graphql/ws", "protocol": "graphql-ws" },
      "headers": [{ "name": "Authorization", "isRequired": true, "isSecret": true }],
      "introspection": true,
      "schemaUrl": "/graphql/schema.graphql",
      "_meta": { "io.github.cubicecho.symphony/role": "unified" }
    }
  ]
}
```

It is served as `application/vnd.cubicecho.graphql-services+json` with open CORS, `Cache-Control: public,
max-age=3600`, an `ETag` and `304`. URLs can be absolute or paths on the document's host. Readers accept any
1.x `specVersion` and keep fields they don't know. Don't put tokens, private hosts or per-user data in it.

## mDNS

Service type `_graphql._tcp`, instance name = the app's display name, port = its HTTP port.

| TXT key | Example | Meaning |
| --- | --- | --- |
| `txtvers` | `1` | Version of this TXT layout |
| `path` | `/graphql` | The main endpoint |
| `doc` | `/.well-known/graphql-services.json` | The services document |
| `tls` | `1` | Present when the host is HTTPS |

mDNS needs multicast, which Docker's default bridge network drops, so a container that advertises needs
`network_mode: host`.

## Using it beside mcp-discovery

| | mcp-discovery | graphql-mdns-discovery |
| --- | --- | --- |
| Service type | `_mcp._tcp` | `_graphql._tcp` |
| HTTP paths | `/.well-known/ai-catalog.json`, `*/server-card` | `/.well-known/graphql-services.json` |
| Advertise / watch | `advertise`, `watchServers` | `advertiseGraphql`, `watchGraphqlServices` |
| mDNS responder | shared through discovery-core | shared through discovery-core |

- Mount both middlewares, in either order. Each answers only its own paths and passes everything else on.
- Advertise both, even under the same instance name and port. Each watcher sees only its own type.
- Stop either one alone. The other stays resolvable: the shared responder puts back the host address
  records that bonjour-service would otherwise withdraw for both.
- Import from both without aliasing. The only names both export are the shared ones from discovery-core
  (the errors, `hostSlug`, the defaults), and those are the same objects, so `instanceof` works across them.
- Give each its own setting in your app (e.g. `MCP_MDNS` and `GRAPHQL_MDNS`). Neither package reads env.

`tests/coexistence.test.ts` checks all of this, over real multicast when not in CI.
