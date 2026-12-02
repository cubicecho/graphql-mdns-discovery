import { DocumentFetchError, InvalidDocumentError } from '@cubicecho/discovery-core';
import { afterEach, describe, expect, it } from 'vitest';
import { discoverGraphql } from '../../src/client/discover.ts';
import { GRAPHQL_SERVICES_MEDIA_TYPE } from '../../src/core/consts.ts';
import { GRAPHQL_SERVICES_SPEC_VERSION } from '../../src/document/graphql-services.ts';
import { startServer, type TestServer } from '../helpers.ts';

let server: TestServer | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

/**
 * Starts a server that answers every request with this JSON, recording the Accept header.
 *
 * @param body - What to answer with.
 * @returns The server's origin, and the Accept header of the last request.
 */
async function serveJson(body: unknown): Promise<{ origin: string; seen: { accept?: string } }> {
  const seen: { accept?: string } = {};
  server = await startServer((request, response) => {
    seen.accept = request.headers.accept;
    response.end(JSON.stringify(body));
  });
  return { origin: server.origin, seen };
}

describe('discoverGraphql', () => {
  it('reads the services, and reports a bad entry without failing the rest', async () => {
    const { origin, seen } = await serveJson({
      specVersion: GRAPHQL_SERVICES_SPEC_VERSION,
      services: [
        {
          name: 'io.github.cubicecho.test/api',
          endpoint: { url: '/graphql' },
          headers: [{ name: 'Authorization', isRequired: true }],
        },
        { name: 'broken' },
      ],
    });
    const { services, failures } = await discoverGraphql(origin);
    expect(seen.accept).toBe(GRAPHQL_SERVICES_MEDIA_TYPE);
    expect(services.map(({ connection }) => connection)).toEqual([
      { url: `${origin}/graphql`, subscriptions: null, schemaUrl: null, requiredHeaders: ['Authorization'] },
    ]);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ index: 1 });
    expect(failures[0]?.error).toBeInstanceOf(InvalidDocumentError);
  });

  it('rejects, rather than throwing, when the origin is not a URL', async () => {
    const found = discoverGraphql('not a url');
    await expect(found).rejects.toThrow(TypeError);
  });

  it('throws when the document itself cannot be read', async () => {
    const { origin } = await serveJson({ specVersion: '2.0', services: [] });
    await expect(discoverGraphql(origin)).rejects.toThrow(InvalidDocumentError);
    await expect(discoverGraphql('http://127.0.0.1:9', { timeoutMs: 500 })).rejects.toThrow(DocumentFetchError);
  });
});
