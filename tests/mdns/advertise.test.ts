import { describe, expect, it } from 'vitest';
import { advertiseGraphql } from '../../src/mdns/advertise.ts';

describe('advertiseGraphql', () => {
  it('rejects, rather than throwing, when a path is not absolute', async () => {
    const advertisement = advertiseGraphql({ name: 'nas', port: 3000, path: 'graphql' });
    await expect(advertisement).rejects.toThrow(/single "\/"/);
  });
});
