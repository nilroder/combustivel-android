import { describe, it, expect } from 'vitest';
import type { Cycle, Fill, Fuel } from '../src/domain/types';
import { monthKey, addMonths, daysInMonth, daysBetween, periodStart } from '../src/domain/period';
import { monthSummary } from '../src/domain/reports/month';
import { forecast } from '../src/domain/reports/forecast';
import { consumptionAlert } from '../src/domain/reports/alert';

let seq = 0;
const fill = (date: string, total = 100, litres = 20, km = 200, fuel: Fuel = 'Gasolina'): Fill => ({
  id: 'f' + ++seq, carId: 'c1', date, createdAt: seq, station: 'Posto Teste', fuel, litres, total, km, full: true,
});
const cyc = (id: string, date: string, kmL: number, fuel: Fuel = 'Gasolina', valid = true): Cycle => ({
  id, date, station: '', key: '', fuel, km: kmL * 10, litres: 10, cost: 60, n: 1, ok: valid, pure: true, single: true,
  kmL, rkm: 60 / (kmL * 10), valid,
});
const shift = (iso: string, d: number) => {
  const t = new Date(iso + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10);
};
const finiteDeep = (o: unknown): boolean =>
  typeof o === 'number' ? Number.isFinite(o) : o && typeof o === 'object' ? Object.values(o).every(finiteDeep) : true;

describe('period', () => {
  it('month helpers', () => {
    expect(monthKey('2026-03-15')).toBe('2026-03');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2025-11', 3)).toBe('2026-02');
    expect(daysInMonth('2026-02')).toBe(28);
    expect(daysInMonth('2024-02')).toBe(29);
    expect(daysBetween('2026-03-01', '2026-03-31')).toBe(30);
    expect(daysBetween('2026-03-20', '2026-03-10')).toBe(-10);
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2); // DST-safe
  });
  it('periodStart clamps and handles all', () => {
    expect(periodStart('6m', '2026-08-31')).toBe('2026-02-28');
    expect(periodStart('12m', '2026-12-09')).toBe('2025-12-09');
    expect(periodStart('all', '2026-12-09')).toBeNull();
  });
});

describe('monthSummary', () => {
  it('sums spend, litres, km and compares to previous month and average', () => {
    const fills = [fill('2026-05-03', 80, 10, 100), fill('2026-05-20', 80, 10, 100), fill('2026-06-02', 120, 15, 150), fill('2026-06-20', 80, 10, 100)];
    const cycles = [cyc('a', '2026-06-20', 10), cyc('b', '2026-06-02', 12), cyc('x', '2026-06-25', 5, 'Gasolina', false), cyc('c', '2026-05-20', 9)];
    const r = monthSummary(fills, cycles, '2026-06');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.spend).toBe(200); expect(r.litres).toBe(25); expect(r.km).toBe(250);
    expect(r.prevSpend).toBe(160);
    expect(r.vsPrev).toBeCloseTo(0.25, 10);
    expect(r.avgSpend).toBe(160);
    expect(r.vsAvg).toBeCloseTo(0.25, 10);
    expect(r.kmL).toBeCloseTo((100 + 120) / 20, 10);
    expect(r.rkm).not.toBeNull();
  });
  it('prevSpend null when previous month empty; avg uses at most 6 earlier months with gaps', () => {
    const fills = [fill('2026-01-05', 10), fill('2026-02-05', 20), fill('2026-03-05', 30), fill('2026-04-05', 40), fill('2026-05-05', 50), fill('2026-06-05', 60), fill('2026-07-05', 70), fill('2026-09-05', 100)];
    const r = monthSummary(fills, [], '2026-09');
    if (!r.ok) throw new Error('x');
    expect(r.prevSpend).toBeNull(); expect(r.vsPrev).toBeNull();
    expect(r.avgSpend).toBeCloseTo((20 + 30 + 40 + 50 + 60 + 70) / 6, 10);
    expect(r.kmL).toBeNull(); expect(r.rkm).toBeNull();
  });
  it('first month: no prev, no avg; month without fills is ok:false', () => {
    const r = monthSummary([fill('2026-06-05', 50)], [], '2026-06');
    if (!r.ok) throw new Error('x');
    expect(r.avgSpend).toBeNull(); expect(r.vsAvg).toBeNull();
    const e = monthSummary([fill('2026-06-05', 50)], [], '2026-07');
    expect(e).toEqual({ ok: false, need: 'Nenhum abastecimento neste mês.' });
    expect(monthSummary([], [], '2026-07').ok).toBe(false);
  });
});

describe('forecast', () => {
  it('needs 4 fills', () => {
    const r = forecast([fill('2026-01-01'), fill('2026-02-01'), fill('2026-03-01')], '2026-06-01');
    expect(r).toEqual({ ok: false, need: 'Registre mais 1 abastecimento para ver a previsão.' });
    expect(forecast([], '2026-06-01')).toEqual({ ok: false, need: 'Registre mais 4 abastecimentos para ver a previsão.' });
  });
  it('needs 30 days of records', () => {
    const fs = ['2026-06-01', '2026-06-05', '2026-06-10', '2026-06-20'].map((d) => fill(d));
    expect(forecast(fs, '2026-06-21')).toEqual({ ok: false, need: 'A previsão aparece depois de 30 dias de registros.' });
  });
  const today = '2026-06-15';
  const series = Array.from({ length: 13 }, (_, i) => fill(shift(today, -120 + i * 10), 100));
  const spentThisMonth = series.filter((f) => f.date.startsWith('2026-06')).reduce((s, f) => s + f.total, 0);
  it('projects month and year with a 90 day daily rate', () => {
    const r = forecast(series, today);
    if (!r.ok) throw new Error('x');
    expect(Math.abs(r.monthTotal - (spentThisMonth + 10 * 15))).toBeLessThan(0.01);
    expect(Math.abs(r.yearTotal - (series.filter((f) => f.date.startsWith('2026')).reduce((s, f) => s + f.total, 0) + 10 * 199))).toBeLessThan(0.01);
    expect(finiteDeep(r)).toBe(true);
  });
  it('last day of month adds nothing; Jan 1st is finite', () => {
    const t = '2026-06-30';
    const fs = Array.from({ length: 13 }, (_, i) => fill(shift(t, -120 + i * 10), 100));
    const r = forecast(fs, t);
    if (!r.ok) throw new Error('x');
    expect(r.monthTotal).toBe(fs.filter((f) => f.date.startsWith('2026-06')).reduce((s, f) => s + f.total, 0));
    const j = '2027-01-01';
    const fj = Array.from({ length: 13 }, (_, i) => fill(shift(j, -120 + i * 10), 100));
    const rj = forecast(fj, j);
    if (!rj.ok) throw new Error('x');
    expect(Number.isFinite(rj.yearTotal)).toBe(true);
    expect(finiteDeep(rj)).toBe(true);
  });
  it('window excludes the day exactly window days ago and includes today', () => {
    const fs = [fill('2026-03-01', 1000), fill('2026-03-17', 1000), fill('2026-04-01', 30), fill('2026-05-01', 30), fill('2026-06-15', 30)];
    const r = forecast(fs, '2026-06-15'); // window 90 -> (03-17, 06-15]: daily 90/90 = 1
    if (!r.ok) throw new Error('x');
    expect(r.monthTotal).toBeCloseTo(30 + 15, 10);
  });
  it('ignores fills after today', () => {
    const fs = [...series, fill('2026-06-20', 5000)];
    const r = forecast(fs, today);
    if (!r.ok) throw new Error('x');
    expect(Math.abs(r.monthTotal - (spentThisMonth + 150))).toBeLessThan(0.01);
  });
  it('nextFill is last + median of gaps among last 6 fills', () => {
    const dates = ['2026-01-01', '2026-02-01', '2026-02-08', '2026-02-15', '2026-02-23', '2026-03-02', '2026-04-01'];
    // last 6: 02-01,02-08,02-15,02-23,03-02,04-01 -> gaps 7,7,8,7,30 -> median 7
    const r = forecast(dates.map((d) => fill(d)), '2026-04-05');
    if (!r.ok) throw new Error('x');
    expect(r.nextFill).toBe('2026-04-08');
  });
  it('even gap count rounds the mean of the middle two; zero median gives null', () => {
    const d1 = ['2026-01-01', '2026-01-08', '2026-01-16', '2026-02-01'].map((d) => fill(d)); // gaps 7,8,16 median 8
    const r1 = forecast(d1, '2026-02-10');
    if (!r1.ok) throw new Error('x');
    expect(r1.nextFill).toBe('2026-02-09');
    const d2 = ['2026-01-01', '2026-01-08', '2026-01-16', '2026-02-01', '2026-02-01', '2026-02-01'].map((d) => fill(d));
    // last6 gaps 7,8,16,0,0 -> median 7
    const r2 = forecast(d2, '2026-02-10');
    if (!r2.ok) throw new Error('x');
    expect(r2.nextFill).toBe('2026-02-08');
    const d3 = ['2026-01-01', '2026-02-01', '2026-02-01', '2026-02-01', '2026-02-01'].map((d) => fill(d)); // 31,0,0,0 -> median 0
    const r3 = forecast(d3, '2026-03-10');
    if (!r3.ok) throw new Error('x');
    expect(r3.nextFill).toBeNull();
  });
});

describe('consumptionAlert', () => {
  const base = (n: number, kmL: number, fuel: Fuel = 'Gasolina', start = 0) =>
    Array.from({ length: n }, (_, i) => cyc(`${fuel[0]}${start + i}`, shift('2026-01-01', (start + i) * 10), kmL, fuel));
  it('alerts on a drop of at least 12%', () => {
    const cs = [...base(6, 12), ...base(2, 10.4, 'Gasolina', 6)];
    const a = consumptionAlert(cs);
    expect(a).not.toBeNull();
    expect(a!.fuel).toBe('Gasolina');
    expect(a!.recentKmL).toBeCloseTo(10.4, 10);
    expect(a!.avgKmL).toBeCloseTo(12, 10);
    expect(a!.drop).toBeCloseTo(0.1333, 3);
    expect(a!.lastCycleId).toBe('G7');
  });
  it('no alert for 10% drop, short history, or dismissed', () => {
    expect(consumptionAlert([...base(6, 12), ...base(2, 10.8, 'Gasolina', 6)])).toBeNull();
    expect(consumptionAlert([...base(3, 12), ...base(2, 8, 'Gasolina', 3)])).toBeNull();
    const cs = [...base(6, 12), ...base(2, 10.4, 'Gasolina', 6)];
    expect(consumptionAlert(cs, 'G7')).toBeNull();
    expect(consumptionAlert(cs, 'other')).not.toBeNull();
  });
  it('ignores invalid cycles, limits prev to 10, does not mix fuels', () => {
    const inv = cyc('bad', '2026-12-01', 1, 'Gasolina', false);
    expect(consumptionAlert([...base(6, 12), ...base(2, 12, 'Gasolina', 6), inv])).toBeNull();
    const old = base(5, 30, 'Gasolina', 0); // beyond the 10 previous
    const cs = [...old, ...base(10, 12, 'Gasolina', 5), ...base(2, 12, 'Gasolina', 15)];
    expect(consumptionAlert(cs)).toBeNull();
    const mixed = [...base(6, 12, 'Gasolina'), ...base(2, 8, 'Álcool', 6)];
    expect(consumptionAlert(mixed)).toBeNull();
  });
  it('picks the fuel with the most recent last cycle', () => {
    const g = [...base(6, 12, 'Gasolina'), ...base(2, 9, 'Gasolina', 6)];
    const a = [...base(6, 8, 'Álcool', 0), ...base(2, 6, 'Álcool', 6)].map((c) => ({ ...c, date: shift(c.date, 30) }));
    expect(consumptionAlert([...g, ...a])!.fuel).toBe('Álcool');
  });
  it('empty input gives null', () => { expect(consumptionAlert([])).toBeNull(); });
});
