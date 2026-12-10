import type { Fill, Fuel } from '../types';
import { FUELS, byDate } from '../fuels';
import { periodStart, type Period } from '../period';

export type PriceHistory =
  | { ok: false; need: string }
  | { ok: true; series: { fuel: Fuel; points: { date: string; ppl: number }[] }[] };

export function priceHistory(fills: Fill[], period: Period, today: string): PriceHistory {
  const start = periodStart(period, today);
  const inPeriod = fills.filter((x) => x.litres > 0 && (start == null || x.date >= start)).sort(byDate);
  const series = FUELS
    .map((fuel) => ({
      fuel,
      points: inPeriod.filter((x) => x.fuel === fuel).map((x) => ({ date: x.date, ppl: x.total / x.litres })),
    }))
    .filter((s) => s.points.length > 0);
  const n = series.reduce((a, s) => a + s.points.length, 0);
  if (n < 2) return { ok: false, need: 'Registre pelo menos 2 abastecimentos para ver a evolução do preço.' };
  return { ok: true, series };
}
