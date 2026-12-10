import { describe, it, expect } from 'vitest';
import { createRepo } from '../src/data/repo';
import { upsertFill } from '../src/domain/appdata';
import type { Fill, KV } from '../src/domain/types';

function mem(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  const o = { failGet: false, failSet: false };
  const kv: KV = {
    async get(k) { if (o.failGet) throw new Error('get'); return m.has(k) ? m.get(k)! : null; },
    async set(k, v) { if (o.failSet) throw new Error('set'); m.set(k, v); },
  };
  return { m, o, kv };
}

const v1: Omit<Fill, 'carId'>[] = [
  { id: 'a', date: '2024-01-01', createdAt: 1, station: 'Posto A', fuel: 'Gasolina', litres: 30, total: 180, km: 0, full: true, odo: 1000, lat: -1.5, lng: -2.5, acc: 12 },
  { id: 'b', date: '2024-01-10', createdAt: 2, station: 'Posto A', fuel: 'Álcool', litres: 25.5, total: 120.9, km: 300, full: false },
  { id: 'c', date: '2024-01-20', createdAt: 3, station: 'Posto B', fuel: 'Gasolina', litres: 31, total: 190, km: 310, full: true, odo: 1610 },
];
const fill = (id: string): Fill => ({ ...v1[0], id, carId: 'x' });

describe('repo', () => {
  it('fresh install', async () => {
    const { m, kv } = mem();
    const r = createRepo(kv);
    const { data, notice } = await r.load();
    expect(notice).toBeNull();
    expect(data.cars).toHaveLength(1);
    expect(JSON.parse(m.get('cc_data_v2')!).schema).toBe(2);
  });

  it('migrates v1 exactly and leaves v1 keys untouched', async () => {
    const init = {
      cc_fills_v1: JSON.stringify(v1),
      cc_settings: JSON.stringify({ minCycles: 5, suspect: 8, warn: 4 }),
      cc_lastfuel: JSON.stringify('Álcool'),
    };
    const { m, kv } = mem(init);
    const { data, notice } = await createRepo(kv).load();
    expect(notice).toBe('migrated');
    const cid = data.cars[0].id;
    expect(data.fills).toEqual(v1.map((f) => ({ ...f, carId: cid })));
    expect(data.settings).toEqual({ minCycles: 5, suspect: 8, warn: 4 });
    expect(data.lastFuel[cid]).toBe('Álcool');
    for (const k of Object.keys(init)) expect(m.get(k)).toBe((init as any)[k]);
    expect(m.has('cc_fills_v1_corrupt')).toBe(false);
  });

  it('empty v1 array and bad settings/lastfuel fall back', async () => {
    const { kv } = mem({ cc_fills_v1: '[]', cc_settings: '{"minCycles":"x"}', cc_lastfuel: '"Diesel"' });
    const { data, notice } = await createRepo(kv).load();
    expect(notice).toBeNull();
    expect(data.settings).toEqual({ minCycles: 3, suspect: 6, warn: 3 });
    expect(data.lastFuel).toEqual({});
  });

  it('corrupt v1 is backed up, never overwritten', async () => {
    const { m, kv } = mem({ cc_fills_v1: '{oops' });
    const { notice, data } = await createRepo(kv).load();
    expect(notice).toBe('corruptV1');
    expect(data.fills).toEqual([]);
    expect(m.get('cc_fills_v1_corrupt')).toBe('{oops');
    expect(m.get('cc_fills_v1')).toBe('{oops');
    const t = mem({ cc_fills_v1: '{new', cc_fills_v1_corrupt: 'old' });
    await createRepo(t.kv).load();
    expect(t.m.get('cc_fills_v1_corrupt')).toBe('old');
  });

  it('existing v2 wins over v1', async () => {
    const a = mem();
    const first = createRepo(a.kv);
    await first.load();
    await first.update((d) => upsertFill(d, { ...fill('z'), carId: d.activeCarId }));
    const { m, kv } = mem({ cc_data_v2: a.m.get('cc_data_v2')!, cc_fills_v1: JSON.stringify(v1) });
    const { data, notice } = await createRepo(kv).load();
    expect(notice).toBeNull();
    expect(data.fills.map((f) => f.id)).toEqual(['z']);
    expect(m.get('cc_data_v2')).toBe(a.m.get('cc_data_v2'));
  });

  it('v2 missing lastFuel/dismissedAlert is filled in', async () => {
    const a = mem();
    await createRepo(a.kv).load();
    const j = JSON.parse(a.m.get('cc_data_v2')!);
    delete j.lastFuel; delete j.dismissedAlert;
    const { data, notice } = await createRepo(mem({ cc_data_v2: JSON.stringify(j) }).kv).load();
    expect(notice).toBeNull();
    expect(data.lastFuel).toEqual({});
    expect(data.dismissedAlert).toEqual({});
  });

  it('corrupt v2 backed up, v1 not migrated', async () => {
    const { m, kv } = mem({ cc_data_v2: '{"schema":2,"cars":[]}', cc_fills_v1: JSON.stringify(v1) });
    const { data, notice } = await createRepo(kv).load();
    expect(notice).toBe('corruptV2');
    expect(m.get('cc_data_v2_corrupt')).toBe('{"schema":2,"cars":[]}');
    expect(data.fills).toEqual([]);
    const t = mem({ cc_data_v2: 'bad', cc_data_v2_corrupt: 'old' });
    await createRepo(t.kv).load();
    expect(t.m.get('cc_data_v2_corrupt')).toBe('old');
    expect([...t.m.keys()].some((k) => k.startsWith('cc_data_v2_corrupt_'))).toBe(true);
  });

  it('set failure during migration rejects and stays unloaded', async () => {
    const { o, kv } = mem({ cc_fills_v1: JSON.stringify(v1) });
    o.failSet = true;
    const r = createRepo(kv);
    await expect(r.load()).rejects.toThrow();
    o.failSet = false;
    expect(await r.update((d) => d)).toBe(false);
  });

  it('read failure rejects', async () => {
    const { o, kv } = mem();
    o.failGet = true;
    await expect(createRepo(kv).load()).rejects.toThrow();
  });

  it('concurrent updates are both persisted; failed write leaves memory unchanged', async () => {
    const { m, o, kv } = mem();
    const r = createRepo(kv);
    await r.load();
    const id = () => r.data().activeCarId;
    const res = await Promise.all([
      r.update((d) => upsertFill(d, { ...fill('p'), carId: d.activeCarId })),
      r.update((d) => upsertFill(d, { ...fill('q'), carId: d.activeCarId })),
    ]);
    expect(res).toEqual([true, true]);
    expect(JSON.parse(m.get('cc_data_v2')!).fills.map((f: any) => f.id)).toEqual(['p', 'q']);
    o.failSet = true;
    expect(await r.update((d) => upsertFill(d, { ...fill('w'), carId: id() }))).toBe(false);
    expect(r.data().fills).toHaveLength(2);
  });

  it('update before load is false', async () => {
    expect(await createRepo(mem().kv).update((d) => d)).toBe(false);
  });
});
