import { InvalidDocumentError, MDNS_DEFAULTS } from '@cubicecho/discovery-core';
import { describe, expect, it } from 'vitest';
import type { GraphqlDiscovery } from '../../src/client/discover.ts';
import {
  createGraphqlService,
  GRAPHQL_SERVICES_SPEC_VERSION,
  graphqlServiceConnection,
} from '../../src/document/graphql-services.ts';
import { toGraphqlHost } from '../../src/mdns/browse.ts';
import { createGraphqlServiceTracker } from '../../src/mdns/watch-services.ts';

describe('createGraphqlServiceTracker', () => {
  it('reports each service keyed by instance and name, and reports it down when the host leaves', async () => {
    const host = toGraphqlHost({
      name: 'Ethos on nas',
      host: 'nas.local',
      port: 3000,
      addresses: ['10.0.0.2'],
      txt: {},
    });
    const service = createGraphqlService({ name: 'io.github.cubicecho.ethos.nas/api', endpoint: { url: '/graphql' } });
    const discovery: GraphqlDiscovery = {
      documentUrl: host.documentUrl,
      document: { specVersion: GRAPHQL_SERVICES_SPEC_VERSION, services: [service] },
      services: [{ service, connection: graphqlServiceConnection(service, host.documentUrl) }],
      failures: [],
    };
    const events: string[] = [];
    const tracker = createGraphqlServiceTracker(
      {
        onUp: (found) => events.push(`up ${found.key} ${found.connection.url}`),
        onDown: (found) => events.push(`down ${found.key}`),
      },
      async () => discovery,
    );
    await tracker.hostUp(host);
    tracker.hostDown(host);
    expect(events).toEqual([
      'up Ethos on nas/io.github.cubicecho.ethos.nas/api http://10.0.0.2:3000/graphql',
      'down Ethos on nas/io.github.cubicecho.ethos.nas/api',
    ]);
  });

  it('keeps a service whose entry turns invalid, until it fails entryFailureLimit reads in a row', async () => {
    const host = toGraphqlHost({ name: 'nas', host: 'nas.local', port: 3000, addresses: ['10.0.0.2'], txt: {} });
    const service = createGraphqlService({ name: 'com.example.nas/api', endpoint: { url: '/graphql' } });
    const good: GraphqlDiscovery = {
      documentUrl: host.documentUrl,
      document: { specVersion: GRAPHQL_SERVICES_SPEC_VERSION, services: [service] },
      services: [{ service, connection: graphqlServiceConnection(service, host.documentUrl) }],
      failures: [],
    };
    const bad: GraphqlDiscovery = {
      documentUrl: host.documentUrl,
      document: { specVersion: GRAPHQL_SERVICES_SPEC_VERSION, services: ['not an object', { name: service.name }] },
      services: [],
      failures: [0, 1].map((index) => ({ index, error: new InvalidDocumentError('bad entry', host.documentUrl) })),
    };
    const survivableFailures = Array<GraphqlDiscovery>(MDNS_DEFAULTS.entryFailureLimit - 1).fill(bad);
    const readings = [good, ...survivableFailures, good, ...survivableFailures, bad];
    const readsBeforeLimit = readings.length - 1;
    const events: string[] = [];
    const tracker = createGraphqlServiceTracker(
      {
        onUp: ({ key }) => events.push(`up ${key}`),
        onDown: ({ key }) => events.push(`down ${key}`),
        onError: () => undefined,
      },
      async () => readings.shift() ?? good,
    );
    for (let read = 0; read < readsBeforeLimit; read += 1) {
      await tracker.hostUp(host);
    }
    expect(events).toEqual(['up nas/com.example.nas/api']);
    await tracker.hostUp(host);
    expect(events).toEqual(['up nas/com.example.nas/api', 'down nas/com.example.nas/api']);
  });
});
