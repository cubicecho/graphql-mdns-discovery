/**
 * Reading a host's GraphQL services document, bounded in time and size, with each service checked on its own.
 */

import { DiscoveryError, type FetchOptions, type FetchSettings, fetchJson } from '@cubicecho/discovery-core';
import { GRAPHQL_SERVICES_MEDIA_TYPE, GRAPHQL_SERVICES_WELL_KNOWN_PATH } from '../core/consts.ts';
import {
  type GraphqlService,
  type GraphqlServiceConnection,
  type GraphqlServicesEnvelope,
  graphqlServiceConnection,
  parseGraphqlService,
  parseGraphqlServicesEnvelope,
  serviceEntrySource,
} from '../document/graphql-services.ts';

/** A service found in a document, with how to reach it. */
export interface DiscoveredGraphqlService {
  service: GraphqlService;
  connection: GraphqlServiceConnection;
}

/** A document entry that could not be read. */
export interface GraphqlDiscoveryFailure {
  /** Its position in `services`. */
  index: number;
  error: DiscoveryError;
}

/** What a read of one document found. */
export interface GraphqlDiscovery {
  documentUrl: string;
  /** The document as read; its services are the raw entries. */
  document: GraphqlServicesEnvelope;
  /** Every service that was read, in document order. */
  services: DiscoveredGraphqlService[];
  /** Every entry that failed, in document order. */
  failures: GraphqlDiscoveryFailure[];
}

/**
 * Fetches a GraphQL services document and checks its envelope.
 *
 * @param url - The document's URL.
 * @param [overrides] - Fetch settings to change.
 * @param [options] - Abort signal and fetch implementation.
 * @returns The envelope; its services are not yet checked.
 * @throws {@link DocumentFetchError} If it could not be fetched.
 * @throws {@link InvalidDocumentError} If it is not a 1.x document.
 */
export async function fetchGraphqlServicesDocument(
  url: string,
  overrides: Partial<FetchSettings> = {},
  options: FetchOptions = {},
): Promise<GraphqlServicesEnvelope> {
  return parseGraphqlServicesEnvelope(await fetchJson(url, GRAPHQL_SERVICES_MEDIA_TYPE, overrides, options), url);
}

/**
 * Discovers the GraphQL APIs a document lists, wherever it is served (e.g. an mDNS host's `documentUrl`).
 *
 * @param documentUrl - The document's URL; relative URLs in it resolve against this.
 * @param [overrides] - Fetch settings to change.
 * @param [options] - Abort signal and fetch implementation.
 * @returns The document, the services read from it, and the entries that failed.
 * @throws {@link DocumentFetchError} If the document itself could not be fetched.
 * @throws {@link InvalidDocumentError} If it is not a 1.x document.
 *
 * @remarks
 * A document is advisory: check what it claims against the live endpoint before relying on it.
 */
export async function discoverGraphqlDocument(
  documentUrl: string,
  overrides: Partial<FetchSettings> = {},
  options: FetchOptions = {},
): Promise<GraphqlDiscovery> {
  const document = await fetchGraphqlServicesDocument(documentUrl, overrides, options);
  const services: DiscoveredGraphqlService[] = [];
  const failures: GraphqlDiscoveryFailure[] = [];
  for (const [index, entry] of document.services.entries()) {
    try {
      const service = parseGraphqlService(entry, serviceEntrySource(documentUrl, index));
      services.push({ service, connection: graphqlServiceConnection(service, documentUrl) });
    } catch (error) {
      if (error instanceof DiscoveryError) {
        failures.push({ index, error });
        continue;
      }
      throw error;
    }
  }
  return { documentUrl, document, services, failures };
}

/**
 * Discovers the GraphQL APIs a host advertises, from its `/.well-known/graphql-services.json`.
 *
 * @param origin - The host, e.g. `http://nas.local:3000`; any path on it is ignored.
 * @param [overrides] - Fetch settings to change.
 * @param [options] - Abort signal and fetch implementation.
 * @returns The document, the services read from it, and the entries that failed.
 * @throws {@link DocumentFetchError} If the document itself could not be fetched.
 * @throws {@link InvalidDocumentError} If it is not a 1.x document.
 */
export async function discoverGraphql(
  origin: string,
  overrides: Partial<FetchSettings> = {},
  options: FetchOptions = {},
): Promise<GraphqlDiscovery> {
  return discoverGraphqlDocument(new URL(GRAPHQL_SERVICES_WELL_KNOWN_PATH, origin).href, overrides, options);
}
