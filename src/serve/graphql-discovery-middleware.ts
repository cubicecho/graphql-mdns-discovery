/**
 * Serving a host's GraphQL services document at `/.well-known/graphql-services.json`.
 */

import type { IncomingMessage } from 'node:http';
import {
  answeringMiddleware,
  type DocumentHandler,
  type DocumentMiddleware,
  type DocumentSource,
  documentHandler,
  requestOrigin,
  requestPath,
  type ServeSettings,
  writeDocument,
} from '@cubicecho/discovery-core';
import { DEFAULT_GRAPHQL_PATH, GRAPHQL_SERVICES_MEDIA_TYPE, GRAPHQL_SERVICES_WELL_KNOWN_PATH } from '../core/consts.ts';
import {
  createGraphqlServicesDocument,
  type GraphqlServiceDraft,
  type GraphqlServicesDocument,
} from '../document/graphql-services.ts';

/** What a service builder is told about the request it answers. */
export interface GraphqlServiceContext {
  /** The API's endpoint URL as this client reached it. */
  endpointUrl: string;
  /** The origin this client reached the host at, for other URLs (subscriptions, SDL). */
  origin: string;
  request: IncomingMessage;
}

/** One GraphQL API a host advertises. */
export interface AdvertisedGraphqlApi {
  /**
   * The endpoint's path.
   *
   * @defaultValue `DEFAULT_GRAPHQL_PATH`
   */
  path?: string;
  /** Builds the API's entry for a request. */
  service: (context: GraphqlServiceContext) => GraphqlServiceDraft | Promise<GraphqlServiceDraft>;
}

/** Lists the APIs to advertise, asked per request so it can follow config changes. */
export type GraphqlApiSource = (request: IncomingMessage) => AdvertisedGraphqlApi[] | Promise<AdvertisedGraphqlApi[]>;

/**
 * Builds the document for one request, with every URL from the origin the request arrived at.
 *
 * @param apis - The APIs to advertise.
 * @param request - The request.
 * @returns The document.
 * @throws {@link InvalidDocumentError} If a service is not valid.
 */
async function documentFor(apis: GraphqlApiSource, request: IncomingMessage): Promise<GraphqlServicesDocument> {
  const origin = requestOrigin(request);
  const listed = await apis(request);
  const services = await Promise.all(
    listed.map(async (api) => {
      const endpointUrl = new URL(api.path ?? DEFAULT_GRAPHQL_PATH, origin).href;
      const { endpoint = { url: endpointUrl }, ...rest } = await api.service({ endpointUrl, origin, request });
      return { ...rest, endpoint };
    }),
  );
  return createGraphqlServicesDocument(services);
}

/**
 * Middleware that serves `/.well-known/graphql-services.json` and passes every other request to `next`.
 *
 * @param apis - The APIs to advertise.
 * @param [overrides] - Serving settings to change.
 * @returns The middleware; mount it at the root, before any auth guard, since the document is public.
 *
 * @remarks
 * It answers exactly one path, so it can be mounted beside mcp-discovery's `discoveryMiddleware` in either
 * order. A client on the LAN is told LAN addresses and one on localhost is told localhost. Errors from
 * `apis` or a builder go to `next`.
 */
export function graphqlDiscoveryMiddleware(
  apis: GraphqlApiSource,
  overrides: Partial<ServeSettings> = {},
): DocumentMiddleware {
  return answeringMiddleware(async (request, response) => {
    const isDocument = requestPath(request) === GRAPHQL_SERVICES_WELL_KNOWN_PATH;
    if (isDocument === false) {
      return false;
    }
    writeDocument(request, response, await documentFor(apis, request), GRAPHQL_SERVICES_MEDIA_TYPE, overrides);
    return true;
  });
}

/**
 * A handler that serves a GraphQL services document, for routing it yourself.
 *
 * @param source - Returns the document for a request.
 * @param [overrides] - Serving settings to change.
 * @returns The handler.
 */
export function graphqlServicesHandler(
  source: DocumentSource<GraphqlServicesDocument>,
  overrides: Partial<ServeSettings> = {},
): DocumentHandler {
  return documentHandler(GRAPHQL_SERVICES_MEDIA_TYPE, source, overrides);
}
