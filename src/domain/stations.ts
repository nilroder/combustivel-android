import type { Cycle, Fill, Fuel, Settings } from './types';
import { norm } from './fuels';
import { cvOf, sumC } from './cycles';

export const DEFAULTS: Settings = { minCycles: 3, suspect: 6, warn: 3 };

export type Verdict = 'poucos' | 'semref' | 'suspeito' | 'atencao' | 'ok';

export interface StationStat {
  key: string; fuel: Fuel; name: string; visits: number; litres: number; total: number; last: string;
  lat: number | null; lng: number | null;
  cyc: number; kmL: number | null; refKmL: number | null; refN: number; rkm: number | null;
  diff: number | null; margin: number | null; verdict: Verdict; pricePerL: number | null;
}

export function stationStats(fills: Fill[], cycles: Cycle[], opts?: Partial<Settings>): StationStat[] {
  const o = { ...DEFAULTS, ...(opts || {}) };
  const map = new Map<string, { key: string; fuel: Fuel; name: string; visits: number; litres: number; total: number; last: string; lat: number | null; lng: number | null }>();
  for (const x of fills) {
    const key = norm(x.station);
    if (!key) continue;
    const k = key + '|' + x.fuel;
    let g = map.get(k);
    if (!g) { g = { key, fuel: x.fuel, name: x.station, visits: 0, litres: 0, total: 0, last: '', lat: null, lng: null }; map.set(k, g); }
    g.visits++; g.litres += x.litres; g.total += x.total;
    if (x.date >= g.last) { g.last = x.date; g.name = x.station; }
    if (x.lat != null && x.lng != null) { g.lat = x.lat; g.lng = x.lng; }
  }
  const res: StationStat[] = [];
  for (const g of map.values()) {
    const mine = cycles.filter((c) => c.valid && c.single && c.key === g.key && c.fuel === g.fuel);
    const others = cycles.filter((c) => c.valid && c.fuel === g.fuel && c.key !== g.key);
    const s = sumC(mine), ref = sumC(others), all = cycles.filter((c) => c.valid && c.fuel === g.fuel);
    const diff = s.kmL && ref.n >= 2 && ref.kmL ? s.kmL / ref.kmL - 1 : null;
    const cv = cvOf(all) || 0.05;
    const margin = s.n > 0 ? (1.96 * cv) / Math.sqrt(s.n) : null;
    let verdict: Verdict;
    if (s.n < o.minCycles) verdict = 'poucos';
    else if (diff == null) verdict = 'semref';
    else if (diff * 100 <= -o.suspect) verdict = 'suspeito';
    else if (diff * 100 <= -o.warn) verdict = 'atencao';
    else verdict = 'ok';
    res.push({ ...g, cyc: s.n, kmL: s.kmL, refKmL: ref.kmL, refN: ref.n, rkm: s.rkm, diff, margin, verdict, pricePerL: g.litres > 0 ? g.total / g.litres : null });
  }
  const rank: Record<Verdict, number> = { suspeito: 0, atencao: 1, ok: 2, poucos: 3, semref: 4 };
  res.sort((a, b) => rank[a.verdict] - rank[b.verdict] || (b.last < a.last ? -1 : 1));
  return res;
}

export function distM(a: number, b: number, c: number, d: number): number {
  const R = 6371000, t = Math.PI / 180, dl = (c - a) * t, dn = (d - b) * t;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a * t) * Math.cos(c * t) * Math.sin(dn / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearestStation(fills: Fill[], lat: number, lng: number, maxM: number): { name: string; d: number } | null {
  let best: { name: string; d: number } | null = null;
  for (const x of fills) {
    if (x.lat == null || x.lng == null) continue;
    const d = distM(lat, lng, x.lat, x.lng);
    if (d <= maxM && (!best || d < best.d)) best = { name: x.station, d };
  }
  return best;
}
