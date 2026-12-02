/**
 * The GraphQL services document: what a host lists at `/.well-known/graphql-services.json`.
 *
 * There is no standard for advertising a GraphQL API, so the layout is this package's, versioned by
 * `specVersion`. It follows the same rules as an MCP Server Card: it is public, it never carries credentials,
 * it declares headers a client must supply without their values, and readers keep fields they don't know.
 */

import { InvalidDocumentError, parseDocument, specVersionSchema } from '@cubicecho/discovery-core';
import { z } from 'zod';

/** The `specVersion` this package writes. */
export const GRAPHQL_SERVICES_SPEC_VERSION = '1.0';

/** The `specVersion` major this package reads; any minor is accepted. */
const SUPPORTED_MAJOR = 1;

/** The shortest service name, in characters. */
const NAME_MIN_LENGTH = 3;

/** The longest service name, in characters. */
const NAME_MAX_LENGTH = 200;

/** The longest title. */
const TITLE_MAX_LENGTH = 100;

/** The longest description. */
const DESCRIPTION_MAX_LENGTH = 500;

/** Reverse-DNS with one slash, as an MCP Server Card name: `io.github.cubicecho.ethos.nas/api`. */
const NAME_PATTERN = /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/;

/** An absolute http(s) or ws(s) URL, or a path on the document's host. */
const URL_PATTERN = /^(?:(?:https?|wss?):\/\/|\/(?!\/))/;

/** What a document's kind is called in messages. */
const DOCUMENT_KIND = 'GraphQL services document';

/** What one service's kind is called in messages. */
const SERVICE_KIND = 'GraphQL service';

/** The HTTP methods a GraphQL endpoint can take queries on. */
export const GraphqlMethod = { Post: 'POST', Get: 'GET' } as const;
export type GraphqlMethod = (typeof GraphqlMethod)[keyof typeof GraphqlMethod];

/** The subscription transports a service can offer. */
export const SubscriptionProtocol = { GraphqlWs: 'graphql-ws', GraphqlSse: 'graphql-sse' } as const;
export type SubscriptionProtocol = (typeof SubscriptionProtocol)[keyof typeof SubscriptionProtocol];

/** A URL in the document: absolute, or a path that resolves against the document's URL. */
const urlSchema = z.string().regex(URL_PATTERN, 'Must be an http(s) or ws(s) URL, or a path starting with one "/"');

/** A header a client sends with every request; the value is never in the document. */
export const graphqlHeaderSchema = z.looseObject({
  name: z.string().min(1),
  description: z.string().optional(),
  /** The client must supply it, e.g. `Authorization`. */
  isRequired: z.boolean().optional(),
  /** Its value is a secret, so a client should store it as one. */
  isSecret: z.boolean().optional(),
});
/** A header a client sends with every request; never its value. */
export type GraphqlHeader = z.infer<typeof graphqlHeaderSchema>;

/** Where queries and mutations go. */
export const graphqlEndpointSchema = z.looseObject({
  url: urlSchema,
  /** The methods it takes queries on; POST when unstated. */
  methods: z.array(z.enum(GraphqlMethod)).optional(),
});
/** Where a service takes queries and mutations. */
export type GraphqlEndpoint = z.infer<typeof graphqlEndpointSchema>;

/** Where subscriptions go, and over which protocol. */
export const graphqlSubscriptionsSchema = z.looseObject({
  url: urlSchema,
  protocol: z.enum(SubscriptionProtocol),
});
/** Where a service takes subscriptions, and over which protocol. */
export type GraphqlSubscriptions = z.infer<typeof graphqlSubscriptionsSchema>;

/** One GraphQL API a host serves. */
export const graphqlServiceSchema = z.looseObject({
  /** Unique on the network: reverse-DNS with the host's slug, e.g. `io.github.cubicecho.ethos.nas/api`. */
  name: z
    .string()
    .min(NAME_MIN_LENGTH)
    .max(NAME_MAX_LENGTH)
    .regex(NAME_PATTERN, 'Must be reverse-DNS with one slash, e.g. com.example/api'),
  title: z.string().max(TITLE_MAX_LENGTH).optional(),
  description: z.string().max(DESCRIPTION_MAX_LENGTH).optional(),
  /** The API's own version, not the document's `specVersion`. */
  version: z.string().min(1).optional(),
  endpoint: graphqlEndpointSchema,
  /** Absent when the service offers no subscriptions. */
  subscriptions: graphqlSubscriptionsSchema.optional(),
  /** Headers a client sends with every request, without their values. */
  headers: z.array(graphqlHeaderSchema).optional(),
  /** Whether the endpoint answers introspection queries. */
  introspection: z.boolean().optional(),
  /** Where the schema can be downloaded as SDL. */
  schemaUrl: urlSchema.optional(),
  /** Anything else, under reverse-DNS keys, e.g. `{"io.github.cubicecho.symphony/role": "unified"}`. */
  _meta: z.record(z.string(), z.unknown()).optional(),
});
/** One GraphQL API a host serves. */
export type GraphqlService = z.infer<typeof graphqlServiceSchema>;

/** What `createGraphqlService` takes. */
export type GraphqlServiceFields = z.input<typeof graphqlServiceSchema>;

/** A service whose endpoint may still be left out. */
const graphqlServiceDraftSchema = graphqlServiceSchema.partial({ endpoint: true });

/** A service as a middleware's builder returns it: the endpoint may be left out, and is then the advertised path. */
export type GraphqlServiceDraft = z.input<typeof graphqlServiceDraftSchema>;

/**
 * The envelope of a GraphQL services document.
 *
 * @remarks
 * Its services are read one by one (`parseGraphqlService`), so one bad entry doesn't hide the rest.
 */
export const graphqlServicesDocumentSchema = z.looseObject({
  specVersion: specVersionSchema(SUPPORTED_MAJOR),
  services: z.array(z.unknown()),
});

/** A document as read from the network: the envelope valid, the services not yet checked. */
export type GraphqlServicesEnvelope = z.infer<typeof graphqlServicesDocumentSchema>;

/** A GraphQL services document with every service valid, as a host builds it. */
export type GraphqlServicesDocument = Omit<GraphqlServicesEnvelope, 'services'> & { services: GraphqlService[] };

/**
 * Where one entry of a document came from, for a message.
 *
 * @param source - Where the document came from.
 * @param index - The entry's position in `services`.
 * @returns The source with the entry's position, e.g. `http://nas.local/… services[2]`.
 */
export function serviceEntrySource(source: string, index: number): string {
  return `${source} services[${index}]`;
}

/**
 * Validates one service from a document.
 *
 * @param value - The parsed JSON.
 * @param source - Where it came from, for the message.
 * @returns The service.
 * @throws {@link InvalidDocumentError} If it does not match, listing each issue.
 */
export function parseGraphqlService(value: unknown, source: string): GraphqlService {
  return parseDocument(graphqlServiceSchema, value, SERVICE_KIND, source);
}

/**
 * Validates a document's envelope, leaving its services to be read one by one.
 *
 * @param value - The parsed JSON.
 * @param source - Where it came from, for the message.
 * @returns The envelope.
 * @throws {@link InvalidDocumentError} If it is not a 1.x document.
 */
export function parseGraphqlServicesEnvelope(value: unknown, source: string): GraphqlServicesEnvelope {
  return parseDocument(graphqlServicesDocumentSchema, value, DOCUMENT_KIND, source);
}

/**
 * Validates a whole document, every service included.
 *
 * @param value - The parsed JSON.
 * @param source - Where it came from, for the message.
 * @returns The document.
 * @throws {@link InvalidDocumentError} If the envelope or any service does not match.
 */
export function parseGraphqlServicesDocument(value: unknown, source: string): GraphqlServicesDocument {
  const envelope = parseGraphqlServicesEnvelope(value, source);
  const services = envelope.services.map((service, index) =>
    parseGraphqlService(service, serviceEntrySource(source, index)),
  );
  return { ...envelope, services };
}

/**
 * Builds one service, validating it.
 *
 * @param fields - The service.
 * @returns The service.
 * @throws {@link InvalidDocumentError} If it is not valid, so a bad service fails where it is built.
 */
export function createGraphqlService(fields: GraphqlServiceFields): GraphqlService {
  return parseGraphqlService(fields, SERVICE_KIND);
}

/**
 * Builds a GraphQL services document, adding its `specVersion` and validating the result.
 *
 * @param services - The services the host lists.
 * @returns The document.
 * @throws {@link InvalidDocumentError} If a service is not valid.
 */
export function createGraphqlServicesDocument(services: GraphqlServiceFields[]): GraphqlServicesDocument {
  return parseGraphqlServicesDocument({ specVersion: GRAPHQL_SERVICES_SPEC_VERSION, services }, DOCUMENT_KIND);
}

/** How to reach a service: absolute URLs, and the headers the caller must supply. */
export interface GraphqlServiceConnection {
  /** The endpoint for queries and mutations. */
  url: string;
  /** Where subscriptions go, or null when the service offers none. */
  subscriptions: { url: string; protocol: SubscriptionProtocol } | null;
  /** Where the SDL can be downloaded, or null. */
  schemaUrl: string | null;
  /** Names of headers the service requires, e.g. `Authorization`. Empty when none. */
  requiredHeaders: string[];
}

/**
 * Resolves a URL from a document against the document's own URL.
 *
 * @param url - A URL or path from the document.
 * @param base - The document's URL.
 * @returns The absolute URL.
 * @throws {@link InvalidDocumentError} If it doesn't resolve.
 */
function resolveUrl(url: string, base: string): string {
  try {
    return new URL(url, base).href;
  } catch (cause) {
    throw new InvalidDocumentError(`${base} lists a URL that does not resolve: ${url}`, base, { cause });
  }
}

/**
 * How to connect to a service, with every URL made absolute.
 *
 * @param service - A validated service.
 * @param documentUrl - Where the document was read from; relative URLs resolve against it.
 * @returns The connection.
 * @throws {@link InvalidDocumentError} If a URL does not resolve.
 */
export function graphqlServiceConnection(service: GraphqlService, documentUrl: string): GraphqlServiceConnection {
  const { subscriptions } = service;
  return {
    url: resolveUrl(service.endpoint.url, documentUrl),
    subscriptions: subscriptions
      ? { url: resolveUrl(subscriptions.url, documentUrl), protocol: subscriptions.protocol }
      : null,
    schemaUrl: service.schemaUrl === undefined ? null : resolveUrl(service.schemaUrl, documentUrl),
    requiredHeaders: (service.headers ?? []).filter((header) => header.isRequired).map((header) => header.name),
  };
}
