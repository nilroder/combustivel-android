import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { analyze, fuelStats, monthly } from '../src/domain/cycles';
import { checkDraft } from '../src/domain/draft';
import { FUELS } from '../src/domain/fuels';
import { DEFAULTS, stationStats } from '../src/domain/stations';
import type { Fill } from '../src/domain/types';

const v1 = createRequire(import.meta.url)('../legacy/v1/logic.js');

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STATIONS = ['Posto Alfa', 'POSTO ALFA ', 'Posto Beta', 'Auto Posto São João', 'auto posto sao joao', 'Posto Ômega', 'Rede Ágata'];
const COORDS: Record<string, [number, number]> = {
  'Posto Alfa': [-23.55, -46.63], 'Posto Beta': [-23.56, -46.65], 'Posto Ômega': [-23.5, -46.7],
};

function makeFill(r: () => number, i: number): Fill {
  const station = STATIONS[Math.floor(r() * STATIONS.length)];
  const litres = Math.round((10 + r() * 40) * 100) / 100;
  const f: Fill = {
    id: 'f' + i, carId: 'c1',
    date: '2024-' + String(1 + Math.floor(r() * 12)).padStart(2, '0') + '-' + String(1 + Math.floor(r() * 28)).padStart(2, '0'),
    createdAt: i, station, fuel: FUELS[Math.floor(r() * 3)], litres,
    total: Math.round(litres * (3 + r() * 4) * 100) / 100,
    km: r() < 0.1 ? 0 : Math.round(100 + r() * 400), full: r() < 0.7,
  };
  if (r() < 0.2) f.odo = Math.round(1000 + r() * 90000);
  const c = COORDS[station];
  if (c && r() < 0.5) { f.lat = c[0] + r() * 0.01; f.lng = c[1] + r() * 0.01; }
  return f;
}

const clean = (v: unknown) => JSON.parse(JSON.stringify(v));

describe('domain parity with v1 logic.js', () => {
  for (let seed = 1; seed <= 20; seed++) {
    it('seed ' + seed, () => {
      const r = rng(seed);
      const fills = Array.from({ length: 200 }, (_, i) => makeFill(r, i));
      const a = analyze(fills), b = v1.analyze(fills);
      expect(clean(a)).toEqual(clean(b));
      expect(clean(fuelStats(a.cycles))).toEqual(clean(v1.fuelStats(b.cycles)));
      expect(clean(stationStats(fills, a.cycles, DEFAULTS))).toEqual(clean(v1.stationStats(fills, b.cycles, v1.DEFAULTS)));
      expect(clean(monthly(fills))).toEqual(clean(v1.monthly(fills)));
      for (let d = 0; d < 5; d++) {
        const draft = makeFill(r, 1000 + d);
        if (d === 1) draft.litres = 150;
        if (d === 2) draft.km = 1800;
        if (d === 3) draft.total = draft.litres * 20;
        draft.full = d !== 4;
        expect(clean(checkDraft(fills, draft))).toEqual(clean(v1.checkDraft(fills, draft)));
      }
    });
  }
});
