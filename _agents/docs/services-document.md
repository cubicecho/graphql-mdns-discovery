# The services document

The JSON a host serves at `/.well-known/graphql-services.json`: its format, how it is served, how readers treat it, and what must never go in it.

```json
{
  "specVersion": "1.0",
  "services": [
    {
      "name": "com.example.shop.nas/api",
      "title": "Shop",
      "version": "2.1.0",
      "endpoint": { "url": "http://192.168.1.20:3000/graphql", "methods": ["POST"] },
      "subscriptions": { "url": "ws://192.168.1.20:3000/graphql/ws", "protocol": "graphql-ws" },
      "headers": [{ "name": "Authorization", "isRequired": true, "isSecret": true }],
      "introspection": true,
      "schemaUrl": "/graphql/schema.graphql",
      "_meta": { "com.example.shop/role": "unified" }
    }
  ]
}
```

Only `name` and `endpoint.url` are required in an entry.

## Rules

- **`name`**: reverse-DNS with one slash, 3 to 200 characters, unique on the network. Put the host's slug (`hostSlug`) in it.
- **`title`** is at most 100 characters, and **`description`** at most 500.
- **URLs** are absolute `http`, `https`, `ws` or `wss`, or a path with a single leading `/`. A `//host/...` URL is refused.
- **`endpoint.methods`** lists `POST` and/or `GET`. Unstated means POST.
- **`subscriptions.protocol`** is `graphql-ws` or `graphql-sse`.
- **`headers`** names what a client sends. There is no field for a value.
- **Your own fields** go in `_meta` under reverse-DNS keys. Readers keep fields they don't know.

Build documents with `createGraphqlServicesDocument`, or one entry with `createGraphqlService`, so an invalid one throws `InvalidDocumentError` where it is built:

```ts
import { createGraphqlService, createGraphqlServicesDocument } from '@cubicecho/graphql-mdns-discovery';

const service = createGraphqlService({ name: 'com.example.shop.nas/api', endpoint: { url: '/graphql' } });
const document = createGraphqlServicesDocument([service]); // adds specVersion
console.log(JSON.stringify(document));
```

## What must never go in it

It is public: anyone who can reach the host can read it, and open CORS lets a script on any website do so from a visitor's browser. Leave out tokens, header values, per-user data and hosts that shouldn't be known. The package publishes whatever the app passes in and filters nothing.

## The response

The media type is `application/vnd.cubicecho.graphql-services+json` (`GRAPHQL_SERVICES_MEDIA_TYPE`).

- `GET` and `HEAD` answer with open CORS, an `ETag` and `Cache-Control: public, max-age=3600`. `maxAgeSeconds` changes the lifetime.
- A matching `If-None-Match` answers `304`, `OPTIONS` answers `204`, and any other method answers `405`.

## Reading one

Readers accept any 1.x `specVersion` and refuse another major. `parseGraphqlServicesEnvelope` checks the envelope only, and `parseGraphqlService` then checks one entry, which is how `discoverGraphql` keeps one bad entry from hiding the rest. `parseGraphqlServicesDocument` is all or nothing: it throws on the first bad entry.

To get absolute URLs from an entry you parsed yourself, use `graphqlServiceConnection(service, documentUrl)`.
