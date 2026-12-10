import type { Cycle, Fill } from '../types';
import { sumC } from '../cycles';
import { addMonths, monthKey } from '../period';
import { MONTH_AVG_WINDOW } from '../thresholds';

export type MonthSummary =
  | { ok: false; need: string }
  | {
      ok: true;
      spend: number; litres: number; km: number;
      kmL: number | null; rkm: number | null;
      prevSpend: number | null; avgSpend: number | null;
      vsPrev: number | null; vsAvg: number | null;
    };

const ratio = (x: number, base: number | null) => (base ? x / base - 1 : null);

export function monthSummary(fills: Fill[], cycles: Cycle[], month: string): MonthSummary {
  const spendBy = new Map<string, number>();
  for (const f of fills) { const k = monthKey(f.date); spendBy.set(k, (spendBy.get(k) || 0) + f.total); }
  const inMonth = fills.filter((f) => monthKey(f.date) === month);
  if (!inMonth.length) return { ok: false, need: 'Nenhum abastecimento neste mês.' };

  const spend = spendBy.get(month) as number;
  const prevSpend = spendBy.get(addMonths(month, -1)) ?? null;
  const earlier = [...spendBy.keys()].filter((k) => k < month).sort().reverse().slice(0, MONTH_AVG_WINDOW);
  const avgSpend = earlier.length ? earlier.reduce((s, k) => s + (spendBy.get(k) as number), 0) / earlier.length : null;

  const cs = cycles.filter((c) => c.valid && monthKey(c.date) === month);
  const sum = sumC(cs);
  return {
    ok: true,
    spend,
    litres: inMonth.reduce((s, f) => s + f.litres, 0),
    km: inMonth.reduce((s, f) => s + f.km, 0),
    kmL: cs.length ? sum.kmL : null,
    rkm: cs.length ? sum.rkm : null,
    prevSpend, avgSpend,
    vsPrev: ratio(spend, prevSpend),
    vsAvg: ratio(spend, avgSpend),
  };
}
