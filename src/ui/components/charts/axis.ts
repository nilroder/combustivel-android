import { nf } from '../../format';

/** Smallest tick step: labels show at most 2 decimals, so finer steps would repeat labels. */
const MIN_STEP = 0.01;

/** "Nice" axis ticks covering [min, max] (v1 `nice`). */
export function nice(min: number, max: number, n = 4): number[] {
  if (max - min < 1e-9 && min === 0) max = 1;
  else if (max - min < MIN_STEP * n) {
    // Values almost equal (e.g. same price every time): widen around the middle.
    const mid = (min + max) / 2, half = (MIN_STEP * n) / 2;
    const floor = min >= 0 ? 0 : -Infinity;
    min = Math.max(floor, mid - half);
    max = min + MIN_STEP * n;
  }
  const raw = Math.max((max - min) / n, MIN_STEP);
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const steps = p < 0.1 ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]; // 0.025 would need 3 decimals
  const st = (steps.find((m) => m * p >= raw) as number) * p;
  const lo = Math.floor(min / st) * st, hi = Math.ceil(max / st) * st;
  const t: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += st) t.push(+v.toFixed(6));
  return t;
}

/** Decimals one tick needs (0-2). */
const decimals = (v: number): number => (Math.abs(v * 10 - Math.round(v * 10)) > 1e-6 ? 2 : Math.abs(v % 1) > 1e-6 ? 1 : 0);

/** Tick label with only the decimals it needs (up to 2). */
export const tickText = (v: number): string => nf(v, decimals(v));

/** Labels for a whole axis, all with the same number of decimals (6,18 · 6,20, never 6,18 · 6,2). */
export const tickLabels = (ticks: number[]): string[] => {
  const d = Math.max(0, ...ticks.map(decimals));
  return ticks.map((v) => nf(v, d));
};

/** Keyboard activation for SVG marks that act as buttons. */
export const onActivate = (fn: () => void) => (e: { key: string; preventDefault(): void }) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
};
