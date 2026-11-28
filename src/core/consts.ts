/** Media type of a GraphQL services document. */
export const GRAPHQL_SERVICES_MEDIA_TYPE = 'application/vnd.cubicecho.graphql-services+json';

/** Where a host serves its GraphQL services document (RFC 8615). It never overlaps mcp-discovery's paths. */
export const GRAPHQL_SERVICES_WELL_KNOWN_PATH = '/.well-known/graphql-services.json';

/** The endpoint path assumed when an mDNS record names none, and advertised when none is given. */
export const DEFAULT_GRAPHQL_PATH = '/graphql';
