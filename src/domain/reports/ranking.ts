import type { Cycle, Fill, Settings } from '../types';
import { norm } from '../fuels';
import { periodStart } from '../period';
import { stationStats, type StationStat } from '../stations';

export type RankedStation = StationStat & { price12m: number | null; visits12m: number };

export function stationRanking(
  fills: Fill[], cycles: Cycle[], settings: Partial<Settings>, today: string, sort: 'price' | 'yield',
): RankedStation[] {
  const start = periodStart('12m', today) as string;
  const recent = fills.filter((x) => x.date >= start);
  const rows: RankedStation[] = stationStats(fills, cycles, settings).map((s) => {
    const mine = recent.filter((x) => norm(x.station) === s.key && x.fuel === s.fuel);
    const litres = mine.reduce((a, x) => a + x.litres, 0);
    const total = mine.reduce((a, x) => a + x.total, 0);
    return { ...s, price12m: litres > 0 ? total / litres : null, visits12m: mine.length };
  });
  if (sort === 'price') {
    rows.sort((a, b) => (a.price12m == null ? 1 : 0) - (b.price12m == null ? 1 : 0) || (a.price12m ?? 0) - (b.price12m ?? 0));
  }
  return rows;
}
