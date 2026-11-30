# mDNS on the LAN

How to announce a host as `_graphql._tcp`, how to find and watch hosts and APIs on the network, what the TXT record holds, and what Docker needs.

Everything here comes from `@cubicecho/graphql-mdns-discovery/mdns` and needs `bonjour-service`. mDNS says where a host is, and its [services document](services-document.md) says what it serves, so a host that advertises must also [serve the document](serving.md).

Contents: [advertise a host](#advertise-a-host), [watch for APIs](#watch-for-apis), [find hosts only](#find-hosts-only), [the TXT record](#the-txt-record), [Docker](#docker).

## Advertise a host

`createGraphqlAdvertiser` logs an announcement that fails and lets the app carry on. `sync()` starts or stops the announcement to match `isWanted()`.

```ts
import { createServer } from 'node:http';
import { createGraphqlAdvertiser } from '@cubicecho/graphql-mdns-discovery/mdns';

const port = 3000;
const advertiser = createGraphqlAdvertiser({
  isWanted: () => process.env.GRAPHQL_MDNS !== 'off',
  options: () => ({ name: 'Shop on nas', port }),
  log: console.log,
});

// Put the app that serves the document and the API here.
const server = createServer((_request, response) => response.writeHead(404).end());
server.listen(port, '0.0.0.0', () => void advertiser.sync());

process.once('SIGTERM', async () => {
  await advertiser.close();
  process.exit(0);
});
```

- Listen on the LAN, not only on localhost, and advertise after `listen`.
- `name` is what people see when browsing, and is unique on the network for `_graphql._tcp`.
- `options` is read when an announcement starts. A changed port or path takes effect on the next start: `sync()` while one is running does nothing.
- Stop it on shutdown, so browsers drop the host at once.

For a one-off announcement whose failure you handle yourself, `advertiseGraphql` resolves once it has gone out, and rejects with `AdvertiseError` when it doesn't, most often because the name is taken:

```ts
import { AdvertiseError, advertiseGraphql } from '@cubicecho/graphql-mdns-discovery/mdns';

try {
  const advertisement = await advertiseGraphql({ name: 'Shop on nas', port: 3000, path: '/api/graphql' });
  process.once('SIGTERM', () => void advertisement.stop().then(() => process.exit(0)));
} catch (error) {
  if (error instanceof AdvertiseError) {
    console.error(error.message);
  } else {
    throw error;
  }
}
```

## Watch for APIs

```ts
import { type LanGraphqlService, watchGraphqlServices } from '@cubicecho/graphql-mdns-discovery/mdns';

const ownName = 'Shop on nas';
const found = new Map<string, LanGraphqlService>();

const watch = await watchGraphqlServices({
  onUp: (api) => {
    if (api.host.name !== ownName) {
      found.set(api.key, api);
    }
  },
  onDown: ({ key }) => found.delete(key),
  onError: (error) => console.warn(error.message),
});

process.once('SIGTERM', () => void watch.stop());
```

- `key` is `<instance name>/<service name>`. Connect with `connection`, as in [discovering](discovering.md#connection-or-service).
- `onUp` fires for a new API and again when a known one changes. `onDown` fires when the host leaves, its document stops listing the API, or the API's entry is invalid `entryFailureLimit` reads in a row (`MDNS_DEFAULTS`).
- A document that can't be read, and each bad entry in one, goes to `onError`, or out as a process warning when there is no `onError`. While a document can't be read, the APIs already known from it stay known.
- Documents are re-read every `refreshMs` (`MDNS_DEFAULTS`); `watch.refresh()` re-reads them now. `watch.services()` lists what is known.
- `stop()` does not call `onDown`.
- A process that also advertises sees itself, so skip its own instance name.
- Anything on the LAN can advertise. Decide what to connect to by policy, not by a name.

## Find hosts only

```ts
import { discoverGraphqlDocument } from '@cubicecho/graphql-mdns-discovery';
import { findGraphqlHosts } from '@cubicecho/graphql-mdns-discovery/mdns';

for (const host of await findGraphqlHosts({ browseMs: 2000 })) {
  const { services } = await discoverGraphqlDocument(host.documentUrl);
  console.log(host.name, services.map(({ connection }) => connection.url));
}
```

`watchGraphqlHosts` reports hosts as they come and go, without reading their documents. `host.origin` uses the first IPv4 address announced, and the mDNS name only when there is none, so a host advertised with `tls: true` needs a certificate that covers that address.

## The TXT record

| Key | Example | Meaning |
| --- | --- | --- |
| `txtvers` | `1` | Version of this layout |
| `path` | `/graphql` | The main endpoint |
| `doc` | `/.well-known/graphql-services.json` | The services document |
| `tls` | `1` | Present when the host speaks HTTPS |

A reader takes the default for a path that is missing or isn't a plain absolute path, so another vendor's `_graphql._tcp` record still parses. Writing is strict: advertising such a path throws.

## Docker

mDNS needs multicast, and Docker's default bridge network drops it. A container that advertises or browses needs host networking:

```yaml
services:
  app:
    network_mode: host
```
