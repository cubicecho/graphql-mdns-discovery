# Beside mcp-discovery

How one app uses this package and `@cubicecho/mcp-discovery` together, to announce a GraphQL API and an MCP endpoint at once, and why neither disturbs the other.

```ts
import { hostname } from 'node:os';
import { graphqlDiscoveryMiddleware, hostSlug } from '@cubicecho/graphql-mdns-discovery';
import { advertiseGraphql } from '@cubicecho/graphql-mdns-discovery/mdns';
import { airIdentifier, createServerCard, discoveryMiddleware } from '@cubicecho/mcp-discovery';
import { advertise } from '@cubicecho/mcp-discovery/mdns';
import express from 'express';

const port = 3000;
const name = `com.example.shop.${hostSlug(hostname())}/app`;
const app = express();

app.use(
  discoveryMiddleware(() => [
    {
      path: '/mcp',
      identifier: airIdentifier('example.com', 'shop'),
      card: ({ endpointUrl }) =>
        createServerCard({
          name,
          version: '1.0.0',
          description: 'The shop.',
          remotes: [{ type: 'streamable-http', url: endpointUrl }],
        }),
    },
  ]),
);
app.use(graphqlDiscoveryMiddleware(() => [{ service: () => ({ name }) }]));

app.listen(port, '0.0.0.0', async (error) => {
  if (error) {
    throw error;
  }
  const instance = `Shop on ${hostname()}`;
  try {
    await advertise({ name: instance, port });
    await advertiseGraphql({ name: instance, port });
  } catch (cause) {
    console.error('LAN discovery is off:', cause);
  }
});
```

| | mcp-discovery | graphql-mdns-discovery |
| --- | --- | --- |
| Service type | `_mcp._tcp` | `_graphql._tcp` |
| HTTP paths | `/.well-known/ai-catalog.json`, `*/server-card` | `/.well-known/graphql-services.json` |
| Advertise, watch | `advertise`, `watchServers` | `advertiseGraphql`, `watchGraphqlServices` |
| mDNS responder | shared, one per process | shared, one per process |

- Mount both middlewares, in either order. Each answers only its own paths and passes the rest on.
- Advertise both, even under the same instance name and port. Each watcher sees only its own service type.
- Stop either one alone. The other stays resolvable, because the shared responder puts back the host's address records.
- Import from both without aliasing. The only names both export come from `@cubicecho/discovery-core` (the errors, `hostSlug`, the defaults). They are the same objects, so `instanceof` works across the two, as long as npm installs one copy of discovery-core (`npm ls @cubicecho/discovery-core`).
- Give each its own setting in the app, such as `MCP_MDNS` and `GRAPHQL_MDNS`. Neither package reads the environment.
