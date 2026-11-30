# Install

What to install, which entry point each function comes from, and when the optional mDNS peer is needed.

```sh
npm install @cubicecho/graphql-mdns-discovery zod
npm install bonjour-service   # only to advertise or browse over mDNS
```

`zod` is a required peer dependency. `bonjour-service` is an optional one, so npm does not install it for you. The package is ESM only and runs on Node, not in a browser: the root entry point loads `node:crypto`.

## Entry points

| Import from | For | Needs `bonjour-service` |
| --- | --- | --- |
| `@cubicecho/graphql-mdns-discovery` | Building, serving and reading the services document over HTTP | No |
| `@cubicecho/graphql-mdns-discovery/mdns` | Advertising and finding hosts on the LAN as `_graphql._tcp` | Yes, when a function that uses the network is called |

`bonjour-service` is loaded on the first call that opens a socket, so importing `./mdns` without it succeeds and `advertiseGraphql`, `findGraphqlHosts`, `watchGraphqlHosts` and `watchGraphqlServices` then reject with "mDNS needs the optional peer dependency bonjour-service".

```ts
import { discoverGraphql, graphqlDiscoveryMiddleware } from '@cubicecho/graphql-mdns-discovery';
import { advertiseGraphql, watchGraphqlServices } from '@cubicecho/graphql-mdns-discovery/mdns';
```

Both entry points re-export what they share with `@cubicecho/discovery-core` (errors, defaults, `hostSlug`), so import those from here and don't install the core yourself.

## Where to go next

- Publish your APIs: [serving](serving.md), then [mDNS](mdns.md#advertise-a-host).
- Find APIs: [discovering](discovering.md) for a known host, [mDNS](mdns.md#watch-for-apis) for the whole LAN.
- The app also serves MCP: [with mcp-discovery](with-mcp-discovery.md).
