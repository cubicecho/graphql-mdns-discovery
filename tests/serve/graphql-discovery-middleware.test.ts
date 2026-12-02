import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { GRAPHQL_SERVICES_MEDIA_TYPE, GRAPHQL_SERVICES_WELL_KNOWN_PATH } from '../../src/core/consts.ts';
import { SubscriptionProtocol } from '../../src/document/graphql-services.ts';
import { graphqlDiscoveryMiddleware } from '../../src/serve/graphql-discovery-middleware.ts';
import { startServer, type TestServer } from '../helpers.ts';

let server: TestServer | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

/**
 * Starts a server whose only route is the middleware; anything it passes on is a 404.
 *
 * @param middleware - The middleware under test.
 * @returns The server.
 */
async function serve(middleware: ReturnType<typeof graphqlDiscoveryMiddleware>): Promise<TestServer> {
  server = await startServer((request, response) => {
    middleware(request, response, (error) => {
      response.writeHead(error ? 500 : 404);
      response.end();
    });
  });
  return server;
}

describe('graphqlDiscoveryMiddleware', () => {
  it('serves the document with URLs from the origin the request reached, filling in the endpoint', async () => {
    const { origin } = await serve(
      graphqlDiscoveryMiddleware(() => [
        { service: () => ({ name: 'io.github.cubicecho.test/api' }) },
        {
          path: '/admin/graphql',
          service: ({ origin: base }) => ({
            name: 'io.github.cubicecho.test/admin',
            subscriptions: { url: `${base}/admin/ws`, protocol: SubscriptionProtocol.GraphqlSse },
          }),
        },
      ]),
    );
    const response = await fetch(`${origin}${GRAPHQL_SERVICES_WELL_KNOWN_PATH}`);
    expect(response.headers.get('content-type')).toBe(GRAPHQL_SERVICES_MEDIA_TYPE);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    const { services } = z.object({ services: z.unknown() }).parse(await response.json());
    expect(services).toEqual([
      { name: 'io.github.cubicecho.test/api', endpoint: { url: `${origin}/graphql` } },
      {
        name: 'io.github.cubicecho.test/admin',
        endpoint: { url: `${origin}/admin/graphql` },
        subscriptions: { url: `${origin}/admin/ws`, protocol: SubscriptionProtocol.GraphqlSse },
      },
    ]);
  });

  it.each(['/graphql', '/.well-known/ai-catalog.json', '/mcp/server-card'])('passes %s on to next', async (path) => {
    const { origin } = await serve(graphqlDiscoveryMiddleware(() => []));
    expect((await fetch(`${origin}${path}`)).status).toBe(404);
  });

  it('answers 304 to a client that holds the current document', async () => {
    const { origin } = await serve(graphqlDiscoveryMiddleware(() => []));
    const url = `${origin}${GRAPHQL_SERVICES_WELL_KNOWN_PATH}`;
    const etag = (await fetch(url)).headers.get('etag') ?? '';
    expect((await fetch(url, { headers: { 'If-None-Match': etag } })).status).toBe(304);
  });

  it('passes an invalid service to next as an error', async () => {
    const { origin } = await serve(graphqlDiscoveryMiddleware(() => [{ service: () => ({ name: 'no-slash' }) }]));
    expect((await fetch(`${origin}${GRAPHQL_SERVICES_WELL_KNOWN_PATH}`)).status).toBe(500);
  });
});
