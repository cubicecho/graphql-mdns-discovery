/**
 * The TXT record a `_graphql._tcp` service carries: where on the host the GraphQL endpoint and the services
 * document are.
 *
 * There is no standard for this; the layout is this package's, versioned by `txtvers`. A record from someone
 * else's `_graphql._tcp` service still parses, with defaults for whatever it leaves out.
 */

import {
  assertLocalPaths,
  FLAG_ON,
  readTxtFlag,
  readTxtPath,
  TXT_TLS_KEY,
  TXT_VERSION_KEY,
} from '@cubicecho/discovery-core/mdns';
import { DEFAULT_GRAPHQL_PATH, GRAPHQL_SERVICES_WELL_KNOWN_PATH } from '../core/consts.ts';

/** The DNS-SD service type, which bonjour-service turns into `_graphql._tcp`. Never `mcp`, so the two don't mix. */
export const GRAPHQL_SERVICE_TYPE = 'graphql';

/** The TXT layout version this package writes. */
const TXT_VERSION = '1';

/** The keys of the TXT record. */
const TxtKey = { Version: TXT_VERSION_KEY, Path: 'path', Document: 'doc', Tls: TXT_TLS_KEY } as const;

/** Where on an advertised host its GraphQL endpoint and document are. */
export interface GraphqlTxtRecord {
  /** Path of the main GraphQL endpoint. */
  path: string;
  /** Path of the host's GraphQL services document. */
  documentPath: string;
  /** The host speaks HTTPS. */
  tls: boolean;
}

/**
 * The TXT record for an advertised GraphQL host.
 *
 * @param record - Where the endpoint and document are.
 * @returns Key-value pairs for bonjour-service's `txt`.
 * @throws If a path is not absolute, since a client would resolve it against the wrong place.
 */
export function buildGraphqlTxtRecord(record: GraphqlTxtRecord): Record<string, string> {
  assertLocalPaths([record.path, record.documentPath]);
  const txt: Record<string, string> = {
    [TxtKey.Version]: TXT_VERSION,
    [TxtKey.Path]: record.path,
    [TxtKey.Document]: record.documentPath,
  };
  if (record.tls) {
    txt[TxtKey.Tls] = FLAG_ON;
  }
  return txt;
}

/**
 * Reads a `_graphql._tcp` TXT record from the network, falling back to defaults for missing or unsafe values.
 *
 * @param txt - The decoded record, or undefined when the service had none.
 * @returns Where the endpoint and document are; `DEFAULT_GRAPHQL_PATH` and the well-known path when unstated.
 */
export function parseGraphqlTxtRecord(txt: Readonly<Record<string, unknown>> | undefined): GraphqlTxtRecord {
  return {
    path: readTxtPath(txt, TxtKey.Path, DEFAULT_GRAPHQL_PATH),
    documentPath: readTxtPath(txt, TxtKey.Document, GRAPHQL_SERVICES_WELL_KNOWN_PATH),
    tls: readTxtFlag(txt, TxtKey.Tls),
  };
}
