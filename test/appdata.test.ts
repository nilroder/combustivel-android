import { describe, it, expect } from 'vitest';
import {
  emptyData, upsertFill, deleteFill, upsertCar, deleteCar, archiveCar, setActive,
  activeCars, scopeFills, scopeCycles, canRemoveCar,
} from '../src/domain/appdata';
import type { Car, Fill } from '../src/domain/types';
import { analyze } from '../src/domain/cycles';

const car = (id: string): Car => ({ id, name: id, icon: '🚙', color: '#123456', fuels: ['Gasolina'], tankL: 40, archived: false });
let n = 0;
const fill = (carId: string, date: string, km: number, extra: Partial<Fill> = {}): Fill => ({
  id: `f${++n}`, carId, date, createdAt: n, station: 'Posto Teste', fuel: 'Gasolina',
  litres: 40, total: 240, km, full: true, ...extra,
});

function two() {
  let d = emptyData();
  const a = d.cars[0].id;
  d = upsertCar(d, car('B'));
  return { d, a, b: 'B' };
}

describe('appdata', () => {
  it('emptyData has one active car', () => {
    const d = emptyData();
    expect(d.cars).toHaveLength(1);
    expect(d.cars[0].name).toBe('Meu carro');
    expect(d.activeCarId).toBe(d.cars[0].id);
    expect(activeCars(d)).toHaveLength(1);
  });

  it('upsertFill moving carId leaves one copy and moves cycles', () => {
    let { d, a, b } = two();
    d = upsertFill(d, fill(a, '2024-01-01', 1000));
    d = upsertFill(d, fill(a, '2024-01-10', 1400, { id: 'mv' }));
    d = upsertFill(d, fill(a, '2024-01-20', 1800));
    const before = scopeCycles(d, a).length;
    expect(before).toBeGreaterThan(0);
    d = upsertFill(d, { ...d.fills.find((f) => f.id === 'mv')!, carId: b });
    expect(d.fills.filter((f) => f.id === 'mv')).toHaveLength(1);
    expect(scopeFills(d, b)).toHaveLength(1);
    expect(scopeCycles(d, a).length).toBeLessThan(before);
    expect(scopeCycles(d, b)).toHaveLength(0);
  });

  it('scopeCycles all = concatenation per car, never spanning cars', () => {
    let { d, a, b } = two();
    for (let i = 0; i < 4; i++) {
      d = upsertFill(d, fill(a, `2024-02-${String(2 * i + 1).padStart(2, '0')}`, 1000 + 400 * i));
      d = upsertFill(d, fill(b, `2024-02-${String(2 * i + 2).padStart(2, '0')}`, 50000 + 300 * i));
    }
    const ca = scopeCycles(d, a), cb = scopeCycles(d, b);
    expect(ca).toHaveLength(3);
    expect(cb).toHaveLength(3);
    expect(scopeCycles(d, 'all')).toEqual([...ca, ...cb]);
    expect(analyze(d.fills).cycles.length).not.toBe(6);
  });

  it('deleteCar removes its fills; deleting active moves active', () => {
    let { d, a, b } = two();
    d = upsertFill(d, fill(a, '2024-03-01', 1000));
    d = upsertFill(d, fill(b, '2024-03-02', 2000));
    d = deleteCar(d, a);
    expect(d.cars.map((c) => c.id)).toEqual([b]);
    expect(d.fills.every((f) => f.carId === b)).toBe(true);
    expect(d.activeCarId).toBe(b);
  });

  it('active moves to first non-archived other car', () => {
    let { d, a } = two();
    d = upsertCar(d, car('C'));
    d = archiveCar(d, 'B', true);
    d = archiveCar(d, a, true);
    expect(d.activeCarId).toBe('C');
  });

  it('last car cannot be deleted or archived', () => {
    const d = emptyData();
    const id = d.cars[0].id;
    expect(canRemoveCar(d, id)).toBe(false);
    expect(() => deleteCar(d, id)).toThrow('last-car');
    expect(() => archiveCar(d, id, true)).toThrow('last-car');
    const two2 = archiveCar(upsertCar(d, car('B')), 'B', true);
    expect(() => deleteCar(two2, id)).toThrow('last-car');
  });

  it('scopeFills all includes archived cars; setActive refuses archived/unknown', () => {
    let { d, a, b } = two();
    d = upsertFill(d, fill(b, '2024-04-01', 10));
    d = archiveCar(d, b, true);
    expect(scopeFills(d, 'all')).toHaveLength(1);
    expect(setActive(d, b)).toBe(d);
    expect(setActive(d, 'nope')).toBe(d);
    expect(setActive(upsertCar(d, car('C')), 'C').activeCarId).toBe('C');
  });

  it('deleteFill and purity', () => {
    let { d, a } = two();
    const f = fill(a, '2024-05-01', 1);
    const d1 = upsertFill(d, f);
    expect(d.fills).toHaveLength(0);
    expect(deleteFill(d1, f.id).fills).toHaveLength(0);
  });
});
