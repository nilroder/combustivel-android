import { describe, expect, it } from 'vitest';
import { nice, tickLabels, tickText } from '../src/ui/components/charts/axis';

const labels = (t: number[]) => t.map(tickText);
const unique = (a: string[]) => new Set(a).size === a.length;

describe('nice axis ticks', () => {
  it('very close prices never produce repeated labels', () => {
    const t = nice(6.183, 6.191);
    expect(unique(labels(t))).toBe(true);
    expect(t[0]).toBeLessThanOrEqual(6.183);
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(6.191);
    expect(t.length).toBeGreaterThanOrEqual(2);
  });

  it('a single repeated price gets a readable axis around it', () => {
    const t = nice(6.19, 6.19);
    expect(unique(labels(t))).toBe(true);
    expect(t[0]).toBeLessThan(6.19);
    expect(t[t.length - 1]).toBeGreaterThan(6.19);
  });

  it('an all-zero series starts at 0, never negative', () => {
    const t = nice(0, 0);
    expect(t[0]).toBe(0);
    expect(t[t.length - 1]).toBeGreaterThan(0);
  });

  it('normal ranges are unchanged', () => {
    expect(nice(0, 400)).toEqual([0, 100, 200, 300, 400]);
    expect(unique(labels(nice(3.9, 6.0)))).toBe(true);
  });
});

describe('tickLabels', () => {
  it('uses the same decimals on the whole axis', () => {
    expect(tickLabels([6.16, 6.18, 6.2, 6.22])).toEqual(['6,16', '6,18', '6,20', '6,22']);
    expect(tickLabels([0, 200, 400])).toEqual(['0', '200', '400']);
  });
});
