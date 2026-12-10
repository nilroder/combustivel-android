import { describe, expect, it } from 'vitest';
import { lastOdo } from '../src/domain/draft';
import { parseNum, uid } from '../src/domain/fuels';
import type { Fill } from '../src/domain/types';

describe('parseNum', () => {
  it('parses pt-BR and plain numbers', () => {
    expect(parseNum('1.234,56')).toBe(1234.56);
    expect(parseNum('R$ 198,90')).toBe(198.9);
    expect(parseNum('42.5')).toBe(42.5);
    expect(parseNum('')).toBeNull();
    expect(parseNum('abc')).toBeNull();
    expect(parseNum(null)).toBeNull();
  });
});

const fill = (id: string, date: string, odo?: number, full = true): Fill => ({
  id, carId: 'c1', date, createdAt: 0, station: 'Posto Alfa', fuel: 'Gasolina', litres: 40, total: 240, km: 400, full, odo,
});

describe('lastOdo', () => {
  it('returns null without odometer readings', () => {
    expect(lastOdo([fill('a', '2024-01-01')], undefined)).toBeNull();
    expect(lastOdo([], 'x')).toBeNull();
  });
  it('returns the odo of the latest-by-date fill that has one', () => {
    const fs = [fill('b', '2024-02-01', 2000), fill('a', '2024-01-01', 1000), fill('c', '2024-03-01')];
    expect(lastOdo(fs, undefined)).toBe(2000);
  });
  it('excludes the given id', () => {
    const fs = [fill('b', '2024-02-01', 2000), fill('a', '2024-01-01', 1000)];
    expect(lastOdo(fs, 'b')).toBe(1000);
    expect(lastOdo([fs[0]], 'b')).toBeNull();
  });
});

describe('uid', () => {
  it('is a unique base36 string', () => {
    expect(uid()).toMatch(/^[0-9a-z]+$/);
    expect(uid()).not.toBe(uid());
  });
});
