/**
 * Watching the local network for GraphQL APIs: mDNS finds the hosts, and their services documents say what
 * they serve.
 */

import type { FetchSettings, MdnsSettings } from '@cubicecho/discovery-core';
import {
  createEntryTracker,
  type EntrySource,
  type EntryTracker,
  type EntryWatchHandlers,
  watchEntries,
} from '@cubicecho/discovery-core/mdns';
import { discoverGraphqlDocument, type GraphqlDiscovery } from '../client/discover.ts';
import type { GraphqlService, GraphqlServiceConnection } from '../document/graphql-services.ts';
import { GRAPHQL_BROWSE, type GraphqlHost } from './browse.ts';

/** A GraphQL API found on the network. */
export interface LanGraphqlService {
  /** Unique on the network: the host's instance name and the service's name, `<instance>/<service name>`. */
  key: string;
  host: GraphqlHost;
  service: GraphqlService;
  /** How to reach it, with absolute URLs. */
  connection: GraphqlServiceConnection;
}

/** What a GraphQL service watch tells its caller. */
export type GraphqlServiceWatchHandlers = EntryWatchHandlers<LanGraphqlService>;

/** Reads the document at a URL; `discoverGraphqlDocument` with the caller's fetch settings. */
export type GraphqlDocumentReader = (documentUrl: string) => Promise<GraphqlDiscovery>;

/** A running GraphQL service watch. */
export interface GraphqlServiceWatch {
  /** The services currently known. */
  services: () => LanGraphqlService[];
  /** Re-reads every known host's document now, instead of waiting for the next refresh. */
  refresh: () => Promise<void>;
  /** Stops browsing and refreshing. */
  stop: () => Promise<void>;
}

/**
 * The names of the services a read could not use, as far as their entries still carry one.
 *
 * @param discovery - The read.
 * @returns The names.
 */
function failedServiceNames(discovery: GraphqlDiscovery): Set<unknown> {
  return new Set(
    discovery.failures.flatMap(({ index }) => {
      const entry: unknown = discovery.document.services[index];
      const hasName = typeof entry === 'object' && entry !== null && 'name' in entry;
      return hasName ? [entry.name] : [];
    }),
  );
}

/**
 * How the entry tracker reads a GraphQL host: its document's services, keyed `<instance>/<service name>`.
 *
 * @param readDocument - Reads a host's document.
 * @returns The source.
 */
export function graphqlServiceSource(readDocument: GraphqlDocumentReader): EntrySource<GraphqlHost, LanGraphqlService> {
  return {
    readHost: async (host) => {
      const discovery = await readDocument(host.documentUrl);
      const failedNames = failedServiceNames(discovery);
      return {
        entries: discovery.services.map(({ service, connection }) => ({
          key: `${host.name}/${service.name}`,
          host,
          service,
          connection,
        })),
        failures: discovery.failures.map((failure) => failure.error),
        isFailed: ({ service }) => failedNames.has(service.name),
      };
    },
    keyOf: (entry) => entry.key,
    fingerprint: (entry) => JSON.stringify([entry.service, entry.connection, entry.host.origin]),
  };
}

/**
 * A tracker that reports GraphQL services through `handlers`, for driving it from something other than mDNS.
 *
 * @param handlers - Told about services coming, changing and going, and about errors.
 * @param readDocument - Reads a host's document.
 * @param [overrides] - mDNS settings to change; `entryFailureLimit` is how many failed reads in a row a service survives.
 * @returns The tracker.
 */
export function createGraphqlServiceTracker(
  handlers: GraphqlServiceWatchHandlers,
  readDocument: GraphqlDocumentReader,
  overrides: Partial<MdnsSettings> = {},
): EntryTracker<GraphqlHost, LanGraphqlService> {
  return createEntryTracker(handlers, graphqlServiceSource(readDocument), overrides);
}

/**
 * Watches the network for GraphQL APIs, reporting each as it appears, changes and goes.
 *
 * @param handlers - Told about services and errors.
 * @param [overrides] - mDNS settings to change; `refreshMs` is how often documents are re-read.
 * @param [fetchOverrides] - Fetch settings for the documents.
 * @returns The watch, to stop when done.
 * @throws If bonjour-service is not installed.
 *
 * @remarks
 * Anything on the LAN can advertise, and a document is unauthenticated: decide what to connect to by policy,
 * not by a name alone. A process that also advertises sees itself; skip its own instance name.
 */
export async function watchGraphqlServices(
  handlers: GraphqlServiceWatchHandlers,
  overrides: Partial<MdnsSettings> = {},
  fetchOverrides: Partial<FetchSettings> = {},
): Promise<GraphqlServiceWatch> {
  const source = graphqlServiceSource((documentUrl) => discoverGraphqlDocument(documentUrl, fetchOverrides));
  const { entries, ...watch } = await watchEntries(GRAPHQL_BROWSE, source, handlers, overrides);
  return { ...watch, services: entries };
}
