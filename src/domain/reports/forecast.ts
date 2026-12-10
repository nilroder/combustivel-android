import type { Fill } from '../types';
import { byDate } from '../fuels';
import { addDays, daysBetween, daysInMonth } from '../period';
import { FORECAST_MIN_FILLS, FORECAST_MIN_SPAN_DAYS, FORECAST_WINDOW_DAYS, NEXT_FILL_LAST_N } from '../thresholds';

export type Forecast =
  | { ok: false; need: string }
  | { ok: true; monthTotal: number; yearTotal: number; nextFill: string | null };

function median(v: number[]): number {
  const s = v.slice().sort((a, b) => a - b);
  const h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
}

export function forecast(fills: Fill[], today: string): Forecast {
  const sorted = fills.filter((f) => f.date <= today).sort(byDate);
  if (sorted.length < FORECAST_MIN_FILLS) {
    const n = FORECAST_MIN_FILLS - sorted.length;
    return { ok: false, need: `Registre mais ${n} ${n === 1 ? 'abastecimento' : 'abastecimentos'} para ver a previsão.` };
  }
  const span = daysBetween(sorted[0].date, today);
  if (span < FORECAST_MIN_SPAN_DAYS) return { ok: false, need: 'A previsão aparece depois de 30 dias de registros.' };

  const window = Math.min(FORECAST_WINDOW_DAYS, span);
  const from = addDays(today, -window); // exclusive
  const daily = sorted.filter((f) => f.date > from).reduce((s, f) => s + f.total, 0) / window;

  const month = today.slice(0, 7), year = today.slice(0, 4);
  const spentMonth = sorted.filter((f) => f.date.startsWith(month)).reduce((s, f) => s + f.total, 0);
  const spentYear = sorted.filter((f) => f.date.startsWith(year)).reduce((s, f) => s + f.total, 0);
  const leftMonth = daysInMonth(month) - Number(today.slice(8, 10));
  const leftYear = daysBetween(today, `${year}-12-31`);

  const last = sorted.slice(-NEXT_FILL_LAST_N);
  const gaps = last.slice(1).map((f, i) => daysBetween(last[i].date, f.date));
  const med = gaps.length ? Math.round(median(gaps)) : 0;

  return {
    ok: true,
    monthTotal: spentMonth + daily * leftMonth,
    yearTotal: spentYear + daily * leftYear,
    nextFill: med > 0 ? addDays(last[last.length - 1].date, med) : null,
  };
}
