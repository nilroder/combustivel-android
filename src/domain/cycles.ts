import type { AnalyzedFill, Cycle, Fill, Fuel } from './types';
import { FUELS, byDate, norm } from './fuels';

interface Acc { km: number; L: number; R: number; n: number; fuels: Set<Fuel>; ok: boolean }
const emptyAcc = (): Acc => ({ km: 0, L: 0, R: 0, n: 0, fuels: new Set(), ok: true });

export function analyze(list: Fill[]): { fills: AnalyzedFill[]; cycles: Cycle[] } {
  const fills: AnalyzedFill[] = list.slice().sort(byDate).map((x) => ({ ...x, cycle: null, pending: false, baseline: false }));
  const cycles: Cycle[] = [];
  let started = false;
  let prevFuel: Fuel | null = null;
  let acc = emptyAcc();
  for (const x of fills) {
    if (!started) {
      if (x.full) { started = true; prevFuel = x.fuel; acc = emptyAcc(); x.baseline = true; }
      continue;
    }
    acc.n++; acc.L += x.litres; acc.R += x.total; acc.fuels.add(x.fuel);
    if (x.km > 0) acc.km += x.km; else acc.ok = false;
    if (x.full) {
      const pure = acc.fuels.size === 1 && acc.fuels.has(prevFuel as Fuel);
      const ok = acc.ok && acc.km > 0 && acc.L > 0;
      const c: Cycle = {
        id: x.id, date: x.date, station: x.station || '', key: norm(x.station), fuel: x.fuel,
        km: acc.km, litres: acc.L, cost: acc.R, n: acc.n, ok, pure, single: acc.n === 1,
        kmL: ok ? acc.km / acc.L : null, rkm: ok ? acc.R / acc.km : null, valid: ok && pure,
      };
      x.cycle = c; cycles.push(c); prevFuel = x.fuel; acc = emptyAcc();
    } else x.pending = true;
  }
  return { fills, cycles };
}

export function sumC(cs: Cycle[]) {
  let km = 0, L = 0, R = 0;
  for (const c of cs) { km += c.km; L += c.litres; R += c.cost; }
  return { n: cs.length, km, L, R, kmL: L > 0 ? km / L : null, rkm: km > 0 ? R / km : null };
}

export function cvOf(cs: Cycle[]): number | null {
  if (cs.length < 3) return null;
  const v = cs.map((c) => c.kmL as number);
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / (v.length - 1));
  return m > 0 ? sd / m : null;
}

export function fuelStats(cycles: Cycle[]): Record<Fuel, ReturnType<typeof sumC> & { cv: number | null }> {
  const out = {} as Record<Fuel, ReturnType<typeof sumC> & { cv: number | null }>;
  for (const f of FUELS) {
    const cs = cycles.filter((c) => c.valid && c.fuel === f);
    out[f] = Object.assign(sumC(cs), { cv: cvOf(cs) });
  }
  return out;
}

export function monthly(fills: Fill[]): { month: string; total: number }[] {
  const m = new Map<string, number>();
  for (const x of fills) {
    const k = (x.date || '').slice(0, 7);
    if (k) m.set(k, (m.get(k) || 0) + x.total);
  }
  return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, v]) => ({ month: k, total: v }));
}
