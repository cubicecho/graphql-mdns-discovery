# Common mistakes

Mistakes in publishing, reading and announcing GraphQL APIs, most of which type-check and fail quietly or far from their cause, each with its fix.

- Publishing: [auth guard](#mounting-the-middleware-behind-an-auth-guard), [sub-path](#mounting-the-middleware-under-a-sub-path), [fixed URLs](#expecting-a-fixed-public-url), [one bad entry](#publishing-one-invalid-entry), [duplicate names](#giving-two-apis-on-a-host-the-same-name)
- Reading: [failures](#reading-only-services), [raw URLs](#connecting-with-the-raw-service-urls), [WebSocket scheme](#passing-an-http-subscription-url-to-a-websocket-client)
- mDNS: [root import](#importing-mdns-functions-from-the-root), [uncaught announcement](#leaving-an-announcement-failure-uncaught), [path in one place](#setting-the-path-in-only-one-place), [mDNS endpoint](#connecting-to-a-hosts-endpointurl), [onUp](#treating-onup-as-new), [throwing handlers](#throwing-in-a-watch-handler), [seeing yourself](#not-expecting-your-own-advertisement), [Docker](#advertising-from-dockers-bridge-network)

## Mounting the middleware behind an auth guard

Clients get the guard's status. `discoverGraphql` rejects with a `DocumentFetchError` (status 401), and a LAN watcher reports that to `onError` and lists no APIs. Mount discovery first:

```ts
import { graphqlDiscoveryMiddleware } from '@cubicecho/graphql-mdns-discovery';
import express, { type RequestHandler } from 'express';

const requireUser: RequestHandler = (_request, response) => void response.sendStatus(401);
const app = express();
app.use(graphqlDiscoveryMiddleware(() => [{ service: () => ({ name: 'com.example.shop/api' }) }]));
app.use(requireUser);
```

## Mounting the middleware under a sub-path

`app.use('/api', discovery)` serves the document at `/api/.well-known/graphql-services.json`, because Express strips the prefix before the middleware compares the path. Clients look at the root and get a 404. Mount it without a path, and put the prefix in the API's own `path`.

## Expecting a fixed public URL

The middleware builds URLs from the request's `Host` header, so a document fetched through `localhost` lists `localhost` URLs, and a proxy that rewrites `Host` makes it list the rewritten host. Behind a TLS-terminating proxy they read `http`. Build other URLs from the `origin` in the context, or [return paths](serving.md#how-urls-are-filled-in).

## Publishing one invalid entry

Reading is per entry, but serving is all or nothing: one entry with a bad `name`, an over-long `title` or a `//host` URL sends the whole request to `next(error)`, and no API is listed. These are runtime checks on strings that types can't catch. Validate entries made from user config with `createGraphqlService`, which throws `InvalidDocumentError`, before listing them.

## Giving two APIs on a host the same name

Nothing rejects it, but a watcher keys APIs by `<instance>/<name>`, so it keeps only the last one. End each name differently: `com.example.shop.nas/api`, `com.example.shop.nas/admin`.

## Reading only services

A resolved `discoverGraphql` doesn't mean every entry was fine. A bad one goes to `failures`, and code that ignores `failures` drops APIs silently.

```ts
import { discoverGraphql } from '@cubicecho/graphql-mdns-discovery';

const { services, failures } = await discoverGraphql('http://nas.local:3000');
for (const { index, error } of failures) {
  console.warn(`services[${index}]: ${error.message}`);
}
console.log(services.length);
```

## Connecting with the raw service URLs

`service.endpoint.url` and `service.schemaUrl` may be paths such as `/graphql`. Only `connection` has absolute URLs.

```ts
import { discoverGraphql } from '@cubicecho/graphql-mdns-discovery';

const { services } = await discoverGraphql('http://nas.local:3000');
for (const { connection } of services) {
  await fetch(connection.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: '{ __typename }' }),
  });
}
```

## Passing an http subscription URL to a WebSocket client

`connection.subscriptions.url` keeps the scheme it was published with, and a path resolves against the document's `http` URL, even when the protocol is `graphql-ws`. Change the scheme for a WebSocket, and leave it for `graphql-sse`.

```ts
import { type GraphqlServiceConnection, SubscriptionProtocol } from '@cubicecho/graphql-mdns-discovery';

export function webSocketUrl({ subscriptions }: GraphqlServiceConnection): string | null {
  return subscriptions?.protocol === SubscriptionProtocol.GraphqlWs
    ? subscriptions.url.replace(/^http/, 'ws')
    : null;
}
```

## Importing mDNS functions from the root

`advertiseGraphql`, `watchGraphqlServices` and the rest of mDNS are exported only by `./mdns`, and need `bonjour-service` installed.

```ts
import { advertiseGraphql, watchGraphqlServices } from '@cubicecho/graphql-mdns-discovery/mdns';
```

## Leaving an announcement failure uncaught

`advertiseGraphql` rejects when the name is taken or multicast is blocked. In an async `listen` callback nothing catches that, and Node ends the process on the unhandled rejection. It also throws an invalid path before it returns a promise, so use `try`/`await`, not `.catch()`. In a server, [`createGraphqlAdvertiser`](mdns.md#advertise-a-host) logs either one and carries on.

## Setting the path in only one place

`path` in the middleware's list and `path` in `advertiseGraphql` are separate, and each defaults to `/graphql`. For an API elsewhere, pass the same path to both. A `documentPath` that isn't the well-known one needs a route of your own: the middleware answers only the well-known path.

## Connecting to a host's endpointUrl

`host.endpointUrl` comes from the TXT record alone, and a missing or unsafe path there silently reads as `/graphql`. It names one endpoint, and says nothing about headers or subscriptions. Read `host.documentUrl` and use each `connection`. Use `documentUrl` rather than `discoverGraphql(host.origin)`, which ignores an advertised `doc` path.

## Treating onUp as new

A watcher calls `onUp` again when an API's entry, connection or address changes. Replace by `key` rather than appending, or a moved API is listed twice.

## Throwing in a watch handler

An error thrown by `onUp` or `onDown` is not sent to `onError`. From a read, it becomes an unhandled rejection, and that host's document is never read again by that watch. Catch inside the handler.

## Not expecting your own advertisement

A process that watches and advertises finds itself. Skip its own instance name (`api.host.name`), or an app that merges what it finds loops into itself.

## Advertising from Docker's bridge network

The bridge drops multicast, so nothing on the LAN sees the host. Run the container with [`network_mode: host`](mdns.md#docker).
