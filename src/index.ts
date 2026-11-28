/**
 * Advertise and discover GraphQL APIs.
 *
 * A host lists its GraphQL APIs in a public document at `/.well-known/graphql-services.json`, giving each
 * one's endpoint, subscription transport, SDL location and the headers a client must supply (never their
 * values). This package builds, validates and serves that document, and on the client side reads it, bounded
 * in time and size, with each entry checked on its own. LAN advertising and browsing as `_graphql._tcp` is the
 * separate `@cubicecho/graphql-mdns-discovery/mdns` export.
 *
 * It is built on `@cubicecho/discovery-core`, as `@cubicecho/mcp-discovery` is, so an app can use both: they
 * serve different paths, advertise different service types, share one mDNS responder, and export different
 * names. The shared errors and defaults are re-exported here.
 */

export {
  DiscoveryError,
  DocumentFetchError,
  FETCH_DEFAULTS,
  type FetchOptions,
  type FetchSettings,
  hostSlug,
  InvalidDocumentError,
  SERVE_DEFAULTS,
  type ServeSettings,
} from '@cubicecho/discovery-core';
export {
  type DiscoveredGraphqlService,
  discoverGraphql,
  discoverGraphqlDocument,
  fetchGraphqlServicesDocument,
  type GraphqlDiscovery,
  type GraphqlDiscoveryFailure,
} from './client/discover.ts';
export { DEFAULT_GRAPHQL_PATH, GRAPHQL_SERVICES_MEDIA_TYPE, GRAPHQL_SERVICES_WELL_KNOWN_PATH } from './core/consts.ts';
export {
  createGraphqlService,
  createGraphqlServicesDocument,
  GRAPHQL_SERVICES_SPEC_VERSION,
  type GraphqlEndpoint,
  type GraphqlHeader,
  GraphqlMethod,
  type GraphqlService,
  type GraphqlServiceConnection,
  type GraphqlServiceDraft,
  type GraphqlServiceFields,
  type GraphqlServicesDocument,
  type GraphqlServicesEnvelope,
  type GraphqlSubscriptions,
  graphqlEndpointSchema,
  graphqlHeaderSchema,
  graphqlServiceConnection,
  graphqlServiceSchema,
  graphqlServicesDocumentSchema,
  graphqlSubscriptionsSchema,
  parseGraphqlService,
  parseGraphqlServicesDocument,
  parseGraphqlServicesEnvelope,
  SubscriptionProtocol,
} from './document/graphql-services.ts';
export {
  type AdvertisedGraphqlApi,
  type GraphqlApiSource,
  type GraphqlServiceContext,
  graphqlDiscoveryMiddleware,
  graphqlServicesHandler,
} from './serve/graphql-discovery-middleware.ts';
