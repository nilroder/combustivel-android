import { describe, it, expect } from 'vitest';
import type { AppData, Car, Cycle, Fill, Fuel } from '../src/domain/types';
import { analyze } from '../src/domain/cycles';
import { stationStats, DEFAULTS } from '../src/domain/stations';
import { lastPrices, fuelChoice } from '../src/domain/reports/fuelChoice';
import { priceHistory } from '../src/domain/reports/priceHistory';
import { stationRanking } from '../src/domain/reports/ranking';
import { compareCars } from '../src/domain/reports/compareCars';
import { availableYears, annualSummary, annualText } from '../src/domain/reports/annual';

let seq = 0;
const fill = (date: string, o: Partial<Fill> = {}): Fill => ({
  id: 'f' + ++seq, carId: 'c1', date, createdAt: seq, station: 'Posto Teste', fuel: 'Gasolina',
  litres: 20, total: 100, km: 200, full: true, ...o,
});
const cyc = (id: string, fuel: Fuel, kmL: number, valid = true, date = '2026-01-01'): Cycle => ({
  id, date, station: '', key: '', fuel, km: kmL * 10, litres: 10, cost: 60, n: 1, ok: valid, pure: true, single: true,
  kmL, rkm: 6 / kmL, valid,
});
const finiteDeep = (o: unknown): boolean =>
  typeof o === 'number' ? Number.isFinite(o) : o && typeof o === 'object' ? Object.values(o).every(finiteDeep) : true;

describe('lastPrices', () => {
  it('latest fill per fuel', () => {
    const p = lastPrices([
      fill('2026-01-01', { fuel: 'Álcool', litres: 10, total: 40 }),
      fill('2026-02-01', { fuel: 'Álcool', litres: 10, total: 42 }),
      fill('2026-01-15', { fuel: 'Gasolina', litres: 10, total: 60 }),
    ]);
    expect(p['Álcool']).toBeCloseTo(4.2);
    expect(p['Gasolina']).toBeCloseTo(6);
    expect(p['Gasolina Aditivada']).toBeUndefined();
    expect(lastPrices([])).toEqual({});
  });
});

describe('fuelChoice', () => {
  const cs = [cyc('a', 'Álcool', 8.4), cyc('g', 'Gasolina', 11.9)];
  it('real mode, tie within 2%', () => {
    const r = fuelChoice(cs, 4.19, 5.99, null);
    expect(r.ok && r.mode).toBe('real');
    if (!r.ok) throw 0;
    expect(r.ratio).toBeCloseTo(0.7059, 3);
    expect(r.best).toBe('empate');
    expect(r.breakEvenAlc).toBeCloseTo(4.228, 2);
    expect(r.tankDiff).toBeNull();
    expect(r.gasFuel).toBe('Gasolina');
  });
  it('alcohol wins with cheaper price', () => {
    const r = fuelChoice(cs, 3.9, 5.99, null);
    expect(r.ok && r.best).toBe('Álcool');
  });
  it('gasoline wins with dear alcohol', () => {
    const r = fuelChoice(cs, 5.5, 5.99, null);
    expect(r.ok && r.best).toBe('Gasolina');
  });
  it('tankDiff with tank', () => {
    const r = fuelChoice(cs, 3.9, 5.99, 50);
    if (!r.ok) throw 0;
    const rA = 3.9 / 8.4, rG = 5.99 / 11.9;
    expect(r.tankDiff).toBeCloseTo(Math.abs(rA - rG) * (50 * 8.4), 5);
  });
  it('generic when only gasoline cycles', () => {
    const r = fuelChoice([cyc('g', 'Gasolina', 11)], 4, 6, null);
    if (!r.ok) throw 0;
    expect(r.mode).toBe('generic');
    expect(r.ratio).toBe(0.7);
    expect(r.rkmAlc).toBeNull();
    expect(r.tankDiff).toBeNull();
    expect(r.breakEvenAlc).toBeCloseTo(4.2);
    expect(r.best).toBe('Álcool');
  });
  it('generic tie / gasoline', () => {
    const t = fuelChoice([], 4.2, 6, null);
    expect(t.ok && t.best).toBe('empate');
    const g = fuelChoice([], 5, 6, null);
    expect(g.ok && g.best).toBe('Gasolina');
  });
  it('uses Aditivada when no Gasolina', () => {
    const r = fuelChoice([cyc('a', 'Álcool', 8), cyc('ad', 'Gasolina Aditivada', 11)], 4, 6, null);
    if (!r.ok) throw 0;
    expect(r.mode).toBe('real');
    expect(r.gasFuel).toBe('Gasolina Aditivada');
    expect(r.kmLGas).toBeCloseTo(11);
  });
  it('ignores invalid cycles', () => {
    const r = fuelChoice([cyc('a', 'Álcool', 8, false), cyc('g', 'Gasolina', 11)], 4, 6, null);
    expect(r.ok && r.mode).toBe('generic');
  });
  it('invalid prices', () => {
    for (const [a, g] of [[0, 6], [4, 0], [null, 6], [4, null]] as const) {
      expect(fuelChoice(cs, a, g, null)).toEqual({ ok: false, need: 'Informe os dois preços.' });
    }
  });
});

describe('priceHistory', () => {
  const fills = [
    fill('2026-01-10', { fuel: 'Álcool', litres: 10, total: 40 }),
    fill('2026-06-10', { fuel: 'Álcool', litres: 10, total: 45 }),
    fill('2026-07-10', { fuel: 'Gasolina', litres: 10, total: 60 }),
    fill('2026-08-10', { fuel: 'Gasolina', litres: 10, total: 62 }),
  ];
  it('splits per fuel and sorts', () => {
    const r = priceHistory(fills, 'all', '2026-12-09');
    if (!r.ok) throw 0;
    expect(r.series.map((s) => s.fuel).sort()).toEqual(['Gasolina', 'Álcool']);
    const a = r.series.find((s) => s.fuel === 'Álcool')!;
    expect(a.points.map((p) => p.date)).toEqual(['2026-01-10', '2026-06-10']);
    expect(a.points[1].ppl).toBeCloseTo(4.5);
  });
  it('filters by period', () => {
    const r = priceHistory(fills, '6m', '2026-12-09'); // start 2026-06-09
    if (!r.ok) throw 0;
    expect(r.series.map((s) => s.fuel)).toEqual(['Álcool', 'Gasolina']);
    expect(r.series[0].points).toHaveLength(1);
  });
  it('needs 2 points', () => {
    expect(priceHistory([fills[0]], 'all', '2026-12-09')).toEqual({
      ok: false, need: 'Registre pelo menos 2 abastecimentos para ver a evolução do preço.',
    });
    expect(priceHistory([], 'all', '2026-12-09').ok).toBe(false);
  });
});

describe('stationRanking', () => {
  const today = '2026-12-09';
  const fills = [
    fill('2026-11-01', { station: 'Alfa', litres: 10, total: 60 }),
    fill('2026-11-10', { station: 'Beta', litres: 10, total: 50 }),
    fill('2026-11-20', { station: 'Gama', litres: 10, total: 55, fuel: 'Álcool' }),
    fill('2025-10-01', { station: 'Velho', litres: 10, total: 30 }), // 14 months old
    fill('2025-10-02', { station: 'Alfa', litres: 10, total: 10 }), // old, excluded from 12m
  ];
  const { cycles } = analyze(fills);
  it('price sort ascending with nulls last', () => {
    const r = stationRanking(fills, cycles, DEFAULTS, today, 'price');
    expect(r.map((x) => x.name)).toEqual(['Beta', 'Gama', 'Alfa', 'Velho']);
    expect(r[3].price12m).toBeNull();
    expect(r[3].visits12m).toBe(0);
  });
  it('12m window excludes old fills', () => {
    const r = stationRanking(fills, cycles, DEFAULTS, today, 'price');
    const alfa = r.find((x) => x.name === 'Alfa')!;
    expect(alfa.price12m).toBeCloseTo(6);
    expect(alfa.visits12m).toBe(1);
    expect(alfa.visits).toBe(2);
  });
  it('yield keeps v1 order and verdict fields', () => {
    const r = stationRanking(fills, cycles, DEFAULTS, today, 'yield');
    const v1 = stationStats(fills, cycles, DEFAULTS);
    expect(r.map((x) => [x.key, x.fuel])).toEqual(v1.map((x) => [x.key, x.fuel]));
    r.forEach((x, i) => {
      const { price12m, visits12m, ...rest } = x;
      expect(rest).toEqual(v1[i]);
    });
  });
  it('empty', () => {
    expect(stationRanking([], [], DEFAULTS, today, 'price')).toEqual([]);
  });
});

describe('compareCars', () => {
  const car = (id: string, archived = false): Car => ({ id, name: id, icon: '🚗', color: '#000', fuels: ['Gasolina'], tankL: null, archived });
  const mk = (cars: Car[], fills: Fill[]): AppData => ({
    schema: 2, cars, fills, activeCarId: cars[0].id, settings: { ...DEFAULTS }, lastFuel: {}, dismissedAlert: {},
  });
  const carFills = (carId: string, litres: number, total: number) => [
    fill('2026-09-01', { carId, km: 0 }),
    fill('2026-10-01', { carId, km: 200, litres, total }),
    fill('2026-11-01', { carId, km: 200, litres, total }),
  ];
  it('one car is not enough', () => {
    const r = compareCars(mk([car('a')], carFills('a', 20, 100)), 'all', '2026-12-09');
    expect(r).toEqual({ ok: false, need: 'Cadastre e registre abastecimentos em pelo menos 2 carros para comparar.' });
  });
  it('excludes archived', () => {
    const d = mk([car('a'), car('b', true)], [...carFills('a', 20, 100), ...carFills('b', 10, 50)]);
    expect(compareCars(d, 'all', '2026-12-09').ok).toBe(false);
  });
  it('computes rows', () => {
    const d = mk([car('a'), car('b')], [...carFills('a', 20, 100), ...carFills('b', 10, 80)]);
    const r = compareCars(d, 'all', '2026-12-09');
    if (!r.ok) throw 0;
    expect(r.rows).toHaveLength(2);
    const a = r.rows.find((x) => x.car.id === 'a')!;
    const b = r.rows.find((x) => x.car.id === 'b')!;
    expect(a.spend).toBe(300);
    expect(a.km).toBe(400);
    expect(a.kmL).toBeCloseTo(10);
    expect(a.rkm).toBeCloseTo(0.5);
    expect(b.kmL).toBeCloseTo(20);
    expect(b.rkm).toBeCloseTo(0.4);
  });
  it('period excludes cars without fills in it', () => {
    const d = mk([car('a'), car('b')], [...carFills('a', 20, 100), ...carFills('b', 10, 80)]);
    expect(compareCars(d, '6m', '2027-06-09').ok).toBe(false);
  });
});

describe('annual', () => {
  const fills = [
    fill('2025-12-20', { station: 'Zeta' }),
    fill('2026-01-10', { station: 'Posto Ágil', litres: 10, total: 50, km: 100 }),
    fill('2026-01-25', { station: 'posto agil', litres: 10, total: 60, km: 100 }),
    fill('2026-03-05', { station: 'Outro', litres: 20, total: 200, km: 200 }),
    fill('2026-03-20', { station: '', litres: 10, total: 40, km: 100 }),
  ];
  const { cycles } = analyze(fills);
  it('availableYears descending', () => {
    expect(availableYears(fills)).toEqual([2026, 2025]);
    expect(availableYears([])).toEqual([]);
  });
  it('summary', () => {
    const s = annualSummary(fills, cycles, 2026);
    if (!s.ok) throw 0;
    expect(s.spend).toBe(350);
    expect(s.litres).toBe(50);
    expect(s.km).toBe(500);
    expect(s.avgPpl).toBeCloseTo(7);
    expect(s.topMonth).toEqual({ month: '2026-03', spend: 240 });
    expect(s.topStation).toEqual({ name: 'posto agil', visits: 2 });
    expect(s.kmL).not.toBeNull();
    expect(finiteDeep(s)).toBe(true);
  });
  it('no fills that year', () => {
    expect(annualSummary(fills, cycles, 2024)).toEqual({ ok: false, need: 'Nenhum abastecimento neste ano.' });
    expect(annualSummary([], [], 2026).ok).toBe(false);
  });
  it('null topStation and kmL', () => {
    const f = [fill('2026-05-01', { station: '' })];
    const s = annualSummary(f, [], 2026);
    if (!s.ok) throw 0;
    expect(s.topStation).toBeNull();
    expect(s.kmL).toBeNull();
  });
  it('text', () => {
    const s = annualSummary(fills, cycles, 2026);
    if (!s.ok) throw 0;
    const t = annualText(s, 'Meu carro');
    expect(t.split('\n')[0]).toBe('Resumo 2026 · Meu carro');
    expect(t).toContain('R$');
    expect(t).toContain('2026');
    expect(t).not.toContain('NaN');
  });
});
