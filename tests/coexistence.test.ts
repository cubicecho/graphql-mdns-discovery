/**
 * An app that uses this package and @cubicecho/mcp-discovery at the same time: one HTTP server, one process,
 * the same instance name on both service types. Nothing either package does may disturb the other.
 */

import * as coreErrors from '@cubicecho/discovery-core';
import { responderHolders } from '@cubicecho/discovery-core/mdns';
import * as mcpRoot from '@cubicecho/mcp-discovery';
import { airIdentifier, createServerCard, discover, discoveryMiddleware } from '@cubicecho/mcp-discovery';
import * as mcpMdns from '@cubicecho/mcp-discovery/mdns';
import { advertise as advertiseMcp, findHosts, type LanServer, watchServers } from '@cubicecho/mcp-discovery/mdns';
import { describe, expect, it } from 'vitest';
import { discoverGraphql } from '../src/client/discover.ts';
import * as graphqlRoot from '../src/index.ts';
import { advertiseGraphql } from '../src/mdns/advertise.ts';
import { type LanGraphqlService, watchGraphqlServices } from '../src/mdns/watch-services.ts';
import * as graphqlMdns from '../src/mdns.ts';
import { graphqlDiscoveryMiddleware } from '../src/serve/graphql-discovery-middleware.ts';
import { deferred, startServer, type TestServer } from './helpers.ts';

// Real multicast on this machine's network. Hosted CI runners don't reliably route it, so that part runs locally only.
const isCi = process.env.CI === 'true';

/**
 * Starts a LAN-reachable server with both packages' middlewares, chained in the order given, and a 404 behind them.
 *
 * @param order - Which middleware answers first.
 * @returns The server.
 */
function app(order: 'mcp-first' | 'graphql-first'): Promise<TestServer> {
  const mcp = discoveryMiddleware(() => [
    {
      path: '/mcp',
      identifier: airIdentifier('test.local', 'app'),
      card: ({ endpointUrl }) =>
        createServerCard({
          name: 'io.github.cubicecho.test/app',
          version: '1.0.0',
          description: 'App.',
          remotes: [{ type: 'streamable-http', url: endpointUrl }],
        }),
    },
  ]);
  const graphql = graphqlDiscoveryMiddleware(() => [{ service: () => ({ name: 'io.github.cubicecho.test/app' }) }]);
  const [first, second] = order === 'mcp-first' ? [mcp, graphql] : [graphql, mcp];
  return startServer((request, response) => {
    first(request, response, () =>
      second(request, response, () => {
        response.writeHead(404);
        response.end();
      }),
    );
  }, '0.0.0.0');
}

describe('beside @cubicecho/mcp-discovery', () => {
  it('exports no name the other package also exports, apart from the shared core it re-exports', () => {
    const ours = new Set([...Object.keys(graphqlRoot), ...Object.keys(graphqlMdns)]);
    const theirs = [...Object.keys(mcpRoot), ...Object.keys(mcpMdns)];
    const clashes = theirs.filter((name) => ours.has(name));
    const allShared = clashes.every((name) => {
      const fromCore: unknown = Reflect.get(coreErrors, name);
      const fromOurs: unknown = Reflect.get(graphqlRoot, name) ?? Reflect.get(graphqlMdns, name);
      const fromTheirs: unknown = Reflect.get(mcpRoot, name) ?? Reflect.get(mcpMdns, name);
      return fromOurs === fromTheirs && (fromCore === undefined || fromCore === fromOurs);
    });
    expect(allShared).toBe(true);
    expect(graphqlRoot.InvalidDocumentError).toBe(mcpRoot.InvalidDocumentError);
    expect(graphqlMdns.AdvertiseError).toBe(mcpMdns.AdvertiseError);
  });

  it.each(['mcp-first', 'graphql-first'] as const)('shares one HTTP app with it (%s)', async (order) => {
    const server = await app(order);
    try {
      const mcp = await discover(server.origin);
      const graphql = await discoverGraphql(server.origin);
      expect(mcp.servers.map(({ card }) => card.name)).toEqual(['io.github.cubicecho.test/app']);
      expect(graphql.services.map(({ connection }) => connection.url)).toEqual([`${server.origin}/graphql`]);
      expect((await fetch(`${server.origin}/graphql`)).status).toBe(404);
    } finally {
      await server.close();
    }
  });

  it.skipIf(isCi)(
    'advertises beside it from one process under one name, and either can stop alone',
    async () => {
      const holdersBefore = responderHolders();
      const name = `coexistence-test-${process.pid}`;
      const server = await app('mcp-first');
      const port = Number(new URL(server.origin).port);

      const mcpUp = deferred<LanServer>();
      const graphqlUp = deferred<LanGraphqlService>();
      const graphqlDown = deferred<LanGraphqlService>();
      const mcpGone: string[] = [];
      const mcpWatch = await watchServers({
        onUp: (found) => {
          if (found.host.name === name) {
            mcpUp.resolve(found);
          }
        },
        onDown: (found) => {
          if (found.host.name === name) {
            mcpGone.push(found.key);
          }
        },
      });
      const graphqlWatch = await watchGraphqlServices({
        onUp: (found) => {
          if (found.host.name === name) {
            graphqlUp.resolve(found);
          }
        },
        onDown: (found) => {
          if (found.host.name === name) {
            graphqlDown.resolve(found);
          }
        },
      });
      try {
        const mcpAd = await advertiseMcp({ name, port });
        const graphqlAd = await advertiseGraphql({ name, port });

        await expect(mcpUp.promise).resolves.toMatchObject({ key: `${name}/io.github.cubicecho.test/app` });
        await expect(graphqlUp.promise).resolves.toMatchObject({ key: `${name}/io.github.cubicecho.test/app` });
        expect((await graphqlUp.promise).connection.url).toMatch(new RegExp(`:${port}/graphql$`));

        await graphqlAd.stop();
        await expect(graphqlDown.promise).resolves.toMatchObject({ host: { name } });

        // The MCP side never heard about the GraphQL service, and is still resolvable with an address.
        const mcpHost = (await findHosts({ browseMs: 1500 })).find((host) => host.name === name);
        expect(mcpHost?.addresses.length).toBeGreaterThan(0);
        expect(mcpGone).toEqual([]);

        await mcpAd.stop();
      } finally {
        await mcpWatch.stop();
        await graphqlWatch.stop();
        await server.close();
      }
      expect(responderHolders()).toBe(holdersBefore);
    },
    30_000,
  );
});
