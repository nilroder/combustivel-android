import type { AppData, Fill, Fuel, KV, LoadNotice, Settings } from '../domain/types';
import { FUELS } from '../domain/fuels';
import { DEFAULTS } from '../domain/stations';
import { emptyData } from '../domain/appdata';

const K_V2 = 'cc_data_v2';
const K_FILLS = 'cc_fills_v1';
const K_SETTINGS = 'cc_settings';
const K_LASTFUEL = 'cc_lastfuel';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function validV2(v: unknown): AppData | null {
  if (!isObj(v) || v.schema !== 2) return null;
  if (!Array.isArray(v.cars) || v.cars.length === 0 || !Array.isArray(v.fills)) return null;
  if (!isObj(v.settings)) return null;
  if (!v.cars.some((c) => isObj(c) && c.id === v.activeCarId)) return null;
  return {
    ...(v as unknown as AppData),
    lastFuel: isObj(v.lastFuel) ? (v.lastFuel as AppData['lastFuel']) : {},
    dismissedAlert: isObj(v.dismissedAlert) ? (v.dismissedAlert as AppData['dismissedAlert']) : {},
  };
}

function validSettings(v: unknown): Settings | null {
  if (!isObj(v)) return null;
  const { minCycles, suspect, warn } = v;
  const ok = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
  return ok(minCycles) && ok(suspect) && ok(warn) ? { minCycles, suspect, warn } as Settings : null;
}

export function createRepo(kv: KV) {
  let current: AppData | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  function enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const p = queue.then(fn);
    queue = p.catch(() => {});
    return p;
  }

  async function backup(key: string, raw: string, onlyIfAbsent: boolean) {
    let bk = key + '_corrupt';
    if ((await kv.get(bk)) != null) {
      if (onlyIfAbsent) return;
      bk = bk + '_' + Date.now();
    }
    await kv.set(bk, raw);
  }

  async function loadInner(): Promise<{ data: AppData; notice: LoadNotice }> {
    let data: AppData;
    let notice: LoadNotice = null;
    const rawV2 = await kv.get(K_V2);
    if (rawV2 != null) {
      const ok = validV2(parse(rawV2));
      if (ok) {
        current = ok;
        return { data: ok, notice: null };
      }
      await backup(K_V2, rawV2, false);
      data = emptyData();
      notice = 'corruptV2';
    } else {
      const rawV1 = await kv.get(K_FILLS);
      data = emptyData();
      if (rawV1 != null) {
        const v1 = parse(rawV1);
        if (!Array.isArray(v1)) {
          await backup(K_FILLS, rawV1, true);
          notice = 'corruptV1';
        } else {
          const carId = data.activeCarId;
          data.fills = v1.map((f: Fill) => ({ ...f, carId }));
          const rawS = await kv.get(K_SETTINGS);
          const s = rawS != null ? validSettings(parse(rawS)) : null;
          data.settings = s ?? { ...DEFAULTS };
          const rawL = await kv.get(K_LASTFUEL);
          if (rawL != null) {
            const lf: unknown = parse(rawL);
            if (typeof lf === 'string' && (FUELS as string[]).includes(lf)) data.lastFuel[carId] = lf as Fuel;
          }
          if (v1.length >= 1) notice = 'migrated';
        }
      }
    }
    await kv.set(K_V2, JSON.stringify(data)); // failure rejects: stay unloaded
    current = data;
    return { data, notice };
  }

  function load() {
    return enqueue(loadInner);
  }

  function data(): AppData {
    if (!current) throw new Error('not-loaded');
    return current;
  }

  function update(fn: (d: AppData) => AppData): Promise<boolean> {
    return enqueue(async () => {
      if (!current) return false;
      try {
        const next = fn(current);
        await kv.set(K_V2, JSON.stringify(next));
        current = next;
        return true;
      } catch {
        return false;
      }
    });
  }

  return { load, data, update };
}
