import { describe, it, expect, vi, beforeEach } from 'vitest';

const upserts: { table: string; rows: any[] }[] = [];

function makeAdmin(existingServices: any[], provider: any = { id: 5, name: 'Fly Smm', api_url: 'https://flysmm.com/api/v2', api_key: 'k' }) {
  return {
    from(table: string) {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        update: () => chain,
        upsert: (rows: any) => {
          upserts.push({ table, rows: Array.isArray(rows) ? rows : [rows] });
          return Promise.resolve({ error: null });
        },
        maybeSingle: () => Promise.resolve({ data: table === 'providers' ? provider : null, error: null }),
        then(resolve: any, reject: any) {
          return Promise.resolve({ data: table === 'services' ? existingServices : [provider], error: null }).then(resolve, reject);
        },
      };
      return chain;
    },
  };
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => (globalThis as any).__adminMock,
}));

vi.mock('../adapters', () => ({
  listServices: vi.fn(),
  getBalance: vi.fn(),
}));

import { syncProviderServices } from '../sync';
import { listServices } from '../adapters';

const panel = (id: string, name: string) => ({
  provider_service_id: id,
  name,
  category: 'Members',
  rate_per_1000_base: 1.5,
  min_qty: 10,
  max_qty: 10000,
  description: null,
  delivery_time: '1h',
});

describe('syncProviderServices', () => {
  beforeEach(() => {
    upserts.length = 0;
    vi.mocked(listServices).mockReset();
  });

  it('never inserts services the admin did not import', async () => {
    (globalThis as any).__adminMock = makeAdmin([
      { id: 1, provider_service_id: '100', is_price_locked: false },
    ]);
    vi.mocked(listServices).mockResolvedValue([
      panel('100', 'Telegram Members'),
      panel('200', 'Telegram Members [never imported]'),
      panel('300', 'Instagram Likes [never imported]'),
    ] as any);

    const result = await syncProviderServices(5);

    expect(result).toEqual({ updated: 1, inserted: 0 });
    expect(upserts).toHaveLength(1);
    expect(upserts[0].rows).toHaveLength(1);
    expect(upserts[0].rows[0].provider_service_id).toBe('100');
  });

  it('leaves a deleted service deleted instead of resurrecting it', async () => {
    (globalThis as any).__adminMock = makeAdmin([]);
    vi.mocked(listServices).mockResolvedValue([
      panel('100', 'Telegram Members'),
      panel('200', 'Telegram Members 2'),
    ] as any);

    const result = await syncProviderServices(5);

    expect(result).toEqual({ updated: 0, inserted: 0 });
    expect(upserts).toHaveLength(0);
  });

  it('keeps a locked price unless the sync is forced', async () => {
    (globalThis as any).__adminMock = makeAdmin([
      { id: 7, provider_service_id: '100', is_price_locked: true },
    ]);
    vi.mocked(listServices).mockResolvedValue([panel('100', 'Telegram Members')] as any);

    await syncProviderServices(5);
    expect(upserts[0].rows[0]).not.toHaveProperty('rate_per_1000_base');
    expect(upserts[0].rows[0]).not.toHaveProperty('is_price_locked');

    upserts.length = 0;
    await syncProviderServices(5, true);
    expect(upserts[0].rows[0].rate_per_1000_base).toBe(1.5);
    expect(upserts[0].rows[0].is_price_locked).toBe(false);
  });
});
