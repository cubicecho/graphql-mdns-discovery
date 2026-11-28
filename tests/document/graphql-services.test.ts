import { InvalidDocumentError } from '@cubicecho/discovery-core';
import { describe, expect, it } from 'vitest';
import {
  createGraphqlService,
  createGraphqlServicesDocument,
  graphqlServiceConnection,
  parseGraphqlServicesDocument,
  parseGraphqlServicesEnvelope,
} from '../../src/document/graphql-services.ts';

const api = {
  name: 'io.github.cubicecho.ethos.nas/api',
  title: 'Ethos',
  version: '2.1.0',
  endpoint: { url: 'http://192.168.1.20:3000/graphql', methods: ['POST' as const] },
  subscriptions: { url: '/graphql/ws', protocol: 'graphql-ws' as const },
  headers: [
    { name: 'Authorization', isRequired: true, isSecret: true },
    { name: 'X-Trace', isRequired: false },
  ],
  introspection: true,
  schemaUrl: '/graphql/schema.graphql',
};

describe('the GraphQL services document', () => {
  it('builds a 1.0 document and keeps fields it does not know', () => {
    const document = createGraphqlServicesDocument([{ ...api, 'x-extra': 1 }]);
    expect(document.specVersion).toBe('1.0');
    expect(document.services[0]).toMatchObject({ name: api.name, 'x-extra': 1 });
  });

  it.each([
    ['a name without a slash', { ...api, name: 'ethos' }],
    ['a protocol-relative URL', { ...api, endpoint: { url: '//evil/graphql' } }],
    ['an unknown subscription protocol', { ...api, subscriptions: { url: '/ws', protocol: 'websocket' } }],
  ])('refuses %s where it is built', (_label, fields) => {
    expect(() => createGraphqlService(fields as never)).toThrow(InvalidDocumentError);
  });

  it('reads any 1.x document and refuses a higher major', () => {
    expect(parseGraphqlServicesEnvelope({ specVersion: '1.7', services: [] }, 'test').specVersion).toBe('1.7');
    expect(() => parseGraphqlServicesDocument({ specVersion: '2.0', services: [] }, 'test')).toThrow(
      /Only specVersion 1.x/,
    );
  });

  it('resolves every URL against the document, and lists the headers a caller must supply', () => {
    const service = createGraphqlService(api);
    expect(graphqlServiceConnection(service, 'http://nas.local:3000/.well-known/graphql-services.json')).toEqual({
      url: 'http://192.168.1.20:3000/graphql',
      subscriptions: { url: 'http://nas.local:3000/graphql/ws', protocol: 'graphql-ws' },
      schemaUrl: 'http://nas.local:3000/graphql/schema.graphql',
      requiredHeaders: ['Authorization'],
    });
  });
});
