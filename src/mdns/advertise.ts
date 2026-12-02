/**
 * Advertising a GraphQL host on the local network as a `_graphql._tcp` service.
 */

import type { MdnsSettings } from '@cubicecho/discovery-core';
import {
  type Advertisement,
  type Advertiser,
  type AdvertiserDeps,
  advertiseService,
  createAdvertiser,
} from '@cubicecho/discovery-core/mdns';
import { DEFAULT_GRAPHQL_PATH, GRAPHQL_SERVICES_WELL_KNOWN_PATH } from '../core/consts.ts';
import { buildGraphqlTxtRecord, GRAPHQL_SERVICE_TYPE } from './txt-record.ts';

/** What to advertise. */
export interface AdvertiseGraphqlOptions {
  /** The instance name people see when browsing, e.g. `Ethos on nas`. Unique on the network for `_graphql._tcp`. */
  name: string;
  /** The HTTP port the host listens on. */
  port: number;
  /**
   * Path of the main GraphQL endpoint.
   *
   * @defaultValue `DEFAULT_GRAPHQL_PATH`
   */
  path?: string;
  /**
   * Path of the host's GraphQL services document.
   *
   * @defaultValue `GRAPHQL_SERVICES_WELL_KNOWN_PATH`
   */
  documentPath?: string;
  /**
   * The host speaks HTTPS.
   *
   * @defaultValue `false`
   */
  tls?: boolean;
  /** The mDNS hostname to advertise; the machine's own name plus `.local` when unset. */
  host?: string;
  /** Told about socket errors after the announcement; they are emitted as process warnings when unset. */
  onError?: (error: Error) => void;
}

/**
 * Advertises a GraphQL host as `_graphql._tcp`, resolving once the announcement has gone out.
 *
 * @param options - The instance name, port and paths.
 * @param [overrides] - mDNS settings to change.
 * @returns The advertisement, to stop on shutdown.
 * @throws {@link AdvertiseError} If the announcement does not go out in time or the socket fails first.
 * @throws If a path is not absolute, or bonjour-service is not installed.
 *
 * @remarks
 * It shares the process's one mDNS responder with mcp-discovery's `advertise`, so an app can announce its MCP
 * endpoint and its GraphQL API together, even under the same instance name, and stop either one alone.
 */
export async function advertiseGraphql(
  options: AdvertiseGraphqlOptions,
  overrides: Partial<MdnsSettings> = {},
): Promise<Advertisement> {
  const {
    name,
    port,
    path = DEFAULT_GRAPHQL_PATH,
    documentPath = GRAPHQL_SERVICES_WELL_KNOWN_PATH,
    tls = false,
    host,
    onError,
  } = options;
  const txt = buildGraphqlTxtRecord({ path, documentPath, tls });
  return advertiseService({ type: GRAPHQL_SERVICE_TYPE, name, port, txt, host, onError }, overrides);
}

/** What a GraphQL advertiser needs from its host; `start` is `advertiseGraphql` unless replaced. */
export interface GraphqlAdvertiserDeps extends Omit<AdvertiserDeps<AdvertiseGraphqlOptions>, 'start'> {
  /**
   * Starts an announcement; replaced in tests.
   *
   * @defaultValue `advertiseGraphql`
   */
  start?: (options: AdvertiseGraphqlOptions) => Promise<Advertisement>;
}

/**
 * A GraphQL advertiser that follows a setting which can change while the process runs.
 *
 * @param deps - The setting, what to announce, the log and optionally the announcer.
 * @returns The advertiser: call `sync()` after each change and `close()` on shutdown.
 *
 * @remarks
 * It announces nothing until the first `sync`.
 */
export function createGraphqlAdvertiser(deps: GraphqlAdvertiserDeps): Advertiser {
  return createAdvertiser({ ...deps, start: deps.start ?? ((options) => advertiseGraphql(options)) });
}
