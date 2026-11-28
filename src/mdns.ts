/**
 * LAN advertising and browsing for GraphQL hosts over mDNS / DNS-SD, as `_graphql._tcp` services.
 *
 * A separate entry point, `@cubicecho/graphql-mdns-discovery/mdns`, because it needs the optional peer
 * dependency bonjour-service. mDNS only says where a host is; its services document, read with
 * `discoverGraphqlDocument`, says what it serves. Every advertisement and browse shares the process's one
 * responder with mcp-discovery and anything else built on `@cubicecho/discovery-core`.
 */

export { MDNS_DEFAULTS, type MdnsSettings } from '@cubicecho/discovery-core';
export {
  AdvertiseError,
  type Advertisement,
  type Advertiser,
  type FoundService,
  type ServiceWatch,
  type ServiceWatchHandlers,
} from '@cubicecho/discovery-core/mdns';
export {
  type AdvertiseGraphqlOptions,
  advertiseGraphql,
  createGraphqlAdvertiser,
  type GraphqlAdvertiserDeps,
} from './mdns/advertise.ts';
export {
  findGraphqlHosts,
  GRAPHQL_BROWSE,
  type GraphqlHost,
  toGraphqlHost,
  watchGraphqlHosts,
} from './mdns/browse.ts';
export {
  buildGraphqlTxtRecord,
  GRAPHQL_SERVICE_TYPE,
  type GraphqlTxtRecord,
  parseGraphqlTxtRecord,
} from './mdns/txt-record.ts';
export {
  createGraphqlServiceTracker,
  type GraphqlDocumentReader,
  type GraphqlServiceWatch,
  type GraphqlServiceWatchHandlers,
  graphqlServiceSource,
  type LanGraphqlService,
  watchGraphqlServices,
} from './mdns/watch-services.ts';
