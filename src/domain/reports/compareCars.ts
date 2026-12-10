import type { AppData, Car } from '../types';
import { activeCars } from '../appdata';
import { analyze, sumC } from '../cycles';
import { periodStart, type Period } from '../period';

export interface CarRow { car: Car; spend: number; litres: number; km: number; kmL: number | null; rkm: number | null }
export type CompareCars = { ok: false; need: string } | { ok: true; rows: CarRow[] };

export function compareCars(d: AppData, period: Period, today: string): CompareCars {
  const start = periodStart(period, today);
  const inPeriod = (date: string) => start == null || date >= start;
  const rows: CarRow[] = [];
  for (const car of activeCars(d)) {
    const all = d.fills.filter((f) => f.carId === car.id);
    const fills = all.filter((f) => inPeriod(f.date));
    if (fills.length === 0) continue;
    const s = sumC(analyze(all).cycles.filter((c) => c.valid && inPeriod(c.date)));
    rows.push({
      car,
      spend: fills.reduce((a, f) => a + f.total, 0),
      litres: fills.reduce((a, f) => a + f.litres, 0),
      km: fills.reduce((a, f) => a + f.km, 0),
      kmL: s.kmL,
      rkm: s.rkm,
    });
  }
  if (rows.length < 2) return { ok: false, need: 'Cadastre e registre abastecimentos em pelo menos 2 carros para comparar.' };
  return { ok: true, rows };
}
