import { describe, expect, it } from 'vitest';
import { toGraphqlHost } from '../../src/mdns/browse.ts';
import { buildGraphqlTxtRecord, parseGraphqlTxtRecord } from '../../src/mdns/txt-record.ts';

describe('the _graphql._tcp TXT record', () => {
  it('round-trips', () => {
    const record = { path: '/api/graphql', documentPath: '/.well-known/graphql-services.json', tls: true };
    expect(buildGraphqlTxtRecord(record)).toEqual({
      txtvers: '1',
      path: '/api/graphql',
      doc: '/.well-known/graphql-services.json',
      tls: '1',
    });
    expect(parseGraphqlTxtRecord(buildGraphqlTxtRecord(record))).toEqual(record);
  });

  it('falls back to the defaults for a missing or unsafe path', () => {
    expect(parseGraphqlTxtRecord({ path: '//evil/graphql' })).toEqual({
      path: '/graphql',
      documentPath: '/.well-known/graphql-services.json',
      tls: false,
    });
  });

  it('turns a found service into the endpoint and document URLs', () => {
    const host = toGraphqlHost({
      name: 'Ethos on nas',
      host: 'nas.local',
      port: 3000,
      addresses: ['192.168.1.20'],
      txt: { path: '/api' },
    });
    expect(host).toMatchObject({
      endpointUrl: 'http://192.168.1.20:3000/api',
      documentUrl: 'http://192.168.1.20:3000/.well-known/graphql-services.json',
    });
  });
});
