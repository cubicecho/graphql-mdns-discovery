/**
 * Finding GraphQL hosts on the local network, by browsing for `_graphql._tcp` services.
 */

import type { MdnsSettings } from '@cubicecho/discovery-core';
import {
  type FoundHost,
  type FoundService,
  findServices,
  type ServiceBrowse,
  type ServiceWatch,
  type ServiceWatchHandlers,
  toFoundHost,
  watchServices,
} from '@cubicecho/discovery-core/mdns';
import { GRAPHQL_SERVICE_TYPE, type GraphqlTxtRecord, parseGraphqlTxtRecord } from './txt-record.ts';

/** A GraphQL host found on the network, with the URLs to reach it. */
export interface GraphqlHost extends FoundHost<GraphqlTxtRecord> {
  /** The main GraphQL endpoint. */
  endpointUrl: string;
  /** The services document, for `discoverGraphqlDocument`. */
  documentUrl: string;
}

/**
 * Turns a found `_graphql._tcp` service into the URLs a client needs.
 *
 * @param service - A service from a bonjour-service browser.
 * @returns The host.
 */
export function toGraphqlHost(service: FoundService): GraphqlHost {
  const found = toFoundHost(service, parseGraphqlTxtRecord);
  return {
    ...found,
    endpointUrl: new URL(found.txt.path, found.origin).href,
    documentUrl: new URL(found.txt.documentPath, found.origin).href,
  };
}

/** What to browse for: `_graphql._tcp`, read as GraphQL hosts. */
export const GRAPHQL_BROWSE: Readonly<ServiceBrowse<GraphqlHost>> = Object.freeze({
  type: GRAPHQL_SERVICE_TYPE,
  toHost: toGraphqlHost,
});

/**
 * Browses for GraphQL hosts until stopped, reporting each as it comes and goes.
 *
 * @param handlers - Called as hosts appear and disappear.
 * @returns The watch, to stop when done.
 * @throws If bonjour-service is not installed.
 */
export function watchGraphqlHosts(handlers: ServiceWatchHandlers<GraphqlHost>): Promise<ServiceWatch<GraphqlHost>> {
  return watchServices(GRAPHQL_BROWSE, handlers);
}

/**
 * Listens for GraphQL hosts for a while, then lists what answered.
 *
 * @param [overrides] - mDNS settings to change; `browseMs` is how long to listen.
 * @returns The hosts, one per advertised instance.
 * @throws If bonjour-service is not installed.
 */
export function findGraphqlHosts(overrides: Partial<MdnsSettings> = {}): Promise<GraphqlHost[]> {
  return findServices(GRAPHQL_BROWSE, overrides);
}
