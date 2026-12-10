import { nf } from '../../format';

/** "Nice" axis ticks covering [min, max] (v1 `nice`). */
export function nice(min: number, max: number, n = 4): number[] {
  if (max - min < 1e-9) { min -= 1; max += 1; }
  const raw = (max - min) / n;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const st = ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw) as number) * p;
  const lo = Math.floor(min / st) * st, hi = Math.ceil(max / st) * st;
  const t: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += st) t.push(+v.toFixed(6));
  return t;
}

/** Tick label with only the decimals it needs (up to 2). */
export const tickText = (v: number): string => nf(v, Math.abs(v * 10 - Math.round(v * 10)) > 1e-6 ? 2 : v % 1 ? 1 : 0);

/** Keyboard activation for SVG marks that act as buttons. */
export const onActivate = (fn: () => void) => (e: { key: string; preventDefault(): void }) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); }
};
