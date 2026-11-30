# Serving the document

How a host publishes its GraphQL APIs at `/.well-known/graphql-services.json`, and how the URLs in that document are worked out for each request.

## With middleware

`graphqlDiscoveryMiddleware` answers that one path and passes every other request to `next`. It takes Node's request and response, so it works in Express and in anything else with that middleware shape.

```ts
import { hostname } from 'node:os';
import { graphqlDiscoveryMiddleware, hostSlug } from '@cubicecho/graphql-mdns-discovery';
import express from 'express';

const app = express();

app.use(
  graphqlDiscoveryMiddleware(() => [
    {
      path: '/graphql', // the default
      service: ({ origin }) => ({
        name: `com.example.shop.${hostSlug(hostname())}/api`,
        title: 'Shop',
        subscriptions: { url: `${origin.replace(/^http/, 'ws')}/graphql/ws`, protocol: 'graphql-ws' },
        headers: [{ name: 'Authorization', isRequired: true, isSecret: true }],
        schemaUrl: '/graphql/schema.graphql',
      }),
    },
    {
      path: '/admin/graphql',
      service: ({ endpointUrl }) => ({
        name: `com.example.shop.${hostSlug(hostname())}/admin`,
        endpoint: { url: endpointUrl, methods: ['POST', 'GET'] },
      }),
    },
  ]),
);

app.listen(3000, '0.0.0.0');
```

- Mount it at the root of the app and before any auth guard. The document is public.
- It only publishes. Serving `/graphql` itself is the app's job.
- The list function and each `service` builder run on every request and may be async, so they can follow live config.
- `name` is reverse-DNS with exactly one slash. Put the host's slug in it so two machines running the same app have different names.

## How URLs are filled in

The middleware takes the origin from the request's `Host` header, and `https` only when the socket itself is TLS. `X-Forwarded-*` headers are ignored. A client on the LAN is told LAN addresses, and one on localhost is told localhost.

- Leave `endpoint` out, and it becomes `path` on that origin.
- Return an `endpoint`, and it replaces the default whole, so it needs its own `url`. Use `endpointUrl` from the context to keep the default.
- Build other URLs from `origin`, or give a path such as `/graphql/schema.graphql`, which readers resolve against the URL they fetched the document from.

Behind a proxy that terminates TLS, the request origin reads as `http`. Return paths instead, so each client resolves them against the URL it used:

```ts
import { graphqlDiscoveryMiddleware } from '@cubicecho/graphql-mdns-discovery';

export const discovery = graphqlDiscoveryMiddleware(() => [
  {
    service: () => ({
      name: 'com.example.shop/api',
      endpoint: { url: '/graphql' },
    }),
  },
]);
```

## Routing it yourself

`graphqlServicesHandler` serves a document you build. It has no path check and fills in no URLs. It rejects when the source throws, so catch that wherever the framework doesn't.

```ts
import { createServer } from 'node:http';
import {
  createGraphqlServicesDocument,
  GRAPHQL_SERVICES_WELL_KNOWN_PATH,
  graphqlServicesHandler,
} from '@cubicecho/graphql-mdns-discovery';

const document = createGraphqlServicesDocument([{ name: 'com.example.shop/api', endpoint: { url: '/graphql' } }]);
const serveDocument = graphqlServicesHandler(() => document);

createServer((request, response) => {
  if (request.url === GRAPHQL_SERVICES_WELL_KNOWN_PATH) {
    serveDocument(request, response).catch((error: unknown) => response.writeHead(500).end(String(error)));
    return;
  }
  response.writeHead(404).end();
}).listen(3000);
```

Both functions take `{ maxAgeSeconds }` as a second argument. The response itself is described in [the services document](services-document.md#the-response).
