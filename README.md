<!-- AI agents: read llms.txt and _agents/docs/ for the full, version-matched API. -->

# @cubicecho/graphql-mdns-discovery

Advertise and discover GraphQL APIs.

There is no standard way for a host to say "I serve a GraphQL API, here". With this package a host lists its
APIs in a public document at `/.well-known/graphql-services.json`: each one's endpoint, its subscription
transport, where to download its SDL, and the headers a client must supply (never their values). On a LAN the
host also announces itself as a `_graphql._tcp` mDNS service, so a client finds APIs without anyone typing in
URLs.

It is the GraphQL counterpart of [`@cubicecho/mcp-discovery`](https://github.com/cubicecho/mcp-discovery), and
both are built on [`@cubicecho/discovery-core`](https://github.com/cubicecho/discovery-core). One app can use
the two together.

## Install

```bash
npm install @cubicecho/graphql-mdns-discovery zod
npm install bonjour-service   # only for the LAN half, ./mdns
```

## Quick start

Publish an Express app's API and announce it on the LAN (`npm install express` too):

```ts
import { hostname } from 'node:os';
import { graphqlDiscoveryMiddleware, hostSlug } from '@cubicecho/graphql-mdns-discovery';
import { createGraphqlAdvertiser } from '@cubicecho/graphql-mdns-discovery/mdns';
import express from 'express';

const port = 3000;
const app = express();

// Before any auth guard: the document is public.
app.use(
  graphqlDiscoveryMiddleware(() => [
    {
      path: '/graphql', // where your GraphQL server is mounted
      service: () => ({
        name: `com.example.shop.${hostSlug(hostname())}/api`,
        title: 'Shop',
        headers: [{ name: 'Authorization', isRequired: true, isSecret: true }],
      }),
    },
  ]),
);

const advertiser = createGraphqlAdvertiser({
  isWanted: () => true,
  options: () => ({ name: `Shop on ${hostname()}`, port }),
  log: console.log,
});

app.listen(port, '0.0.0.0', (error) => {
  if (error) {
    throw error;
  }
  void advertiser.sync();
});

process.once('SIGTERM', async () => {
  await advertiser.close();
  process.exit(0);
});
```

`http://localhost:3000/.well-known/graphql-services.json` now lists the API, and any machine on the network can
find it. To read it from a client, see
[Discovering APIs](https://github.com/cubicecho/graphql-mdns-discovery/blob/main/_agents/docs/discovering.md).

## Documentation

- [Install](https://github.com/cubicecho/graphql-mdns-discovery/blob/main/_agents/docs/01-install.md): peer dependencies and entry points
- [Serving the document](https://github.com/cubicecho/graphql-mdns-discovery/blob/main/_agents/docs/serving.md)
- [Discovering APIs over HTTP](https://github.com/cubicecho/graphql-mdns-discovery/blob/main/_agents/docs/discovering.md)
- [The services document](https://github.com/cubicecho/graphql-mdns-discovery/blob/main/_agents/docs/services-document.md): format, caching, what to keep out
- [mDNS on the LAN](https://github.com/cubicecho/graphql-mdns-discovery/blob/main/_agents/docs/mdns.md): advertising, watching, Docker
- [Beside mcp-discovery](https://github.com/cubicecho/graphql-mdns-discovery/blob/main/_agents/docs/with-mcp-discovery.md)
- [Common mistakes](https://github.com/cubicecho/graphql-mdns-discovery/blob/main/_agents/docs/common-mistakes.md)
- [llms.txt](https://cdn.jsdelivr.net/npm/@cubicecho/graphql-mdns-discovery/llms.txt): the index of all of it, with every export
- [Changelog](https://github.com/cubicecho/graphql-mdns-discovery/blob/main/CHANGELOG.md)

## License

[MIT](https://github.com/cubicecho/graphql-mdns-discovery/blob/main/LICENSE)
