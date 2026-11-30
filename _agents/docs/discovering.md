# Discovering APIs over HTTP

How a client reads the GraphQL APIs a known host lists, which fields to connect with, and where failures show up.

```ts
import { DocumentFetchError, discoverGraphql, InvalidDocumentError } from '@cubicecho/graphql-mdns-discovery';

try {
  const { services, failures } = await discoverGraphql('http://nas.local:3000');
  for (const { service, connection } of services) {
    console.log(service.title ?? service.name, connection.url, connection.requiredHeaders);
  }
  for (const { index, error } of failures) {
    console.warn(`services[${index}] was skipped: ${error.message}`);
  }
} catch (error) {
  if (error instanceof DocumentFetchError) {
    console.error(`could not fetch ${error.source}, status ${error.status ?? 'none'}`);
  } else if (error instanceof InvalidDocumentError) {
    console.error(error.message);
  } else {
    throw error;
  }
}
```

`discoverGraphql` takes an origin and ignores any path on it. When you have the document's own URL, such as an mDNS host's `documentUrl`, call `discoverGraphqlDocument(documentUrl)`, which returns the same thing.

## Errors and failures

- **The whole document can't be read:** the call rejects. `DocumentFetchError` is a network failure, a timeout, an error status or an oversized body; its `status` is null when no response arrived. `InvalidDocumentError` is a body that isn't JSON or isn't a 1.x document. Both extend `DiscoveryError`.
- **One entry is bad:** the call resolves. The entry goes to `failures` with its index, and the rest are in `services`.

## connection or service

Connect with `connection`. Its `url`, `subscriptions.url` and `schemaUrl` are absolute; `subscriptions` and `schemaUrl` are null when the service has none. `requiredHeaders` holds the names of the headers the user must supply, never values.

`service` is the entry as published, for showing to people (`title`, `description`, `version`) and for `_meta` and unknown fields, which are kept. Its URLs may be bare paths. They resolve against the URL you asked for, not the target of a redirect.

A document is unauthenticated and advisory. Check what it claims against the live endpoint, and decide what may be connected to, or sent a token, by your own policy.

## Bounds

Every fetch is bounded in time and size. `FETCH_DEFAULTS` holds the defaults; change them with the second argument, and pass an abort signal or another `fetch` in the third.

```ts
import { discoverGraphql } from '@cubicecho/graphql-mdns-discovery';

const controller = new AbortController();
const discovery = await discoverGraphql(
  'http://nas.local:3000',
  { timeoutMs: 2000, maxDocumentBytes: 100_000 },
  { signal: controller.signal },
);
console.log(discovery.documentUrl, discovery.services.length);
```
