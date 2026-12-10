import type { Cycle, Fuel } from '../types';
import { FUELS, byDate } from '../fuels';
import { ALERT_DROP, ALERT_MIN_PREV, ALERT_RECENT, ALERT_WINDOW } from '../thresholds';

export interface ConsumptionAlert { fuel: Fuel; recentKmL: number; avgKmL: number; drop: number; lastCycleId: string }

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

export function consumptionAlert(cycles: Cycle[], dismissedCycleId?: string): ConsumptionAlert | null {
  let best: (ConsumptionAlert & { date: string }) | null = null;
  for (const fuel of FUELS) {
    const cs = cycles.filter((c) => c.valid && c.fuel === fuel && c.kmL != null).sort(byDate);
    const recent = cs.slice(-ALERT_RECENT);
    const prev = cs.slice(0, -ALERT_RECENT).slice(-ALERT_WINDOW);
    if (recent.length < ALERT_RECENT || prev.length < ALERT_MIN_PREV) continue;
    const recentKmL = mean(recent.map((c) => c.kmL as number));
    const avgKmL = mean(prev.map((c) => c.kmL as number));
    if (!(avgKmL > 0)) continue;
    const drop = 1 - recentKmL / avgKmL;
    const last = recent[recent.length - 1];
    if (drop < ALERT_DROP || last.id === dismissedCycleId) continue;
    if (!best || last.date >= best.date) best = { fuel, recentKmL, avgKmL, drop, lastCycleId: last.id, date: last.date };
  }
  if (!best) return null;
  const { date: _d, ...alert } = best;
  return alert;
}
