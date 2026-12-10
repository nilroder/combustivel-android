import type { Fill, Fuel } from '../../domain/types';
import { analyze, fuelStats, sumC } from '../../domain/cycles';
import { byDate, norm } from '../../domain/fuels';
import { RESULT_BAD, RESULT_WARN } from '../../domain/thresholds';

/** What the Registrar form needs checked before saving. `id` is the fill being edited, or a placeholder. */
export interface DraftFields {
  id: string;
  carId: string;
  station: string;
  litres: number | null;
  total: number | null;
  km: number | null;
}

/** v1's four required-field messages. Km is required only when the car already has another fill. */
export function validateDraft(d: DraftFields, fills: Fill[]): string[] {
  const errs: string[] = [];
  if (!d.station.trim()) errs.push('Informe o posto.');
  if (!(d.litres != null && d.litres > 0)) errs.push('Informe os litros da bomba.');
  if (!(d.total != null && d.total > 0)) errs.push('Informe o valor pago.');
  const others = fills.some((f) => f.carId === d.carId && f.id !== d.id);
  if (others && !(d.km != null && d.km > 0)) errs.push('Informe os km rodados (ou o odômetro).');
  return errs;
}

/** Km driven from the odometer, when it is past the car's last recorded odometer. */
export function kmFromOdo(odo: number | null, last: number | null): number | null {
  if (odo == null || last == null || !(odo > 0) || !(odo > last)) return null;
  return odo - last;
}

/** km after the car changes: while auto-calculated from the odometer, recompute for the new car or clear it. */
export function kmAfterCarChange(kmAuto: boolean, km: string, odo: number | null, newLast: number | null, fmt: (n: number) => string): { km: string; kmAuto: boolean } {
  if (!kmAuto) return { km, kmAuto };
  const k = kmFromOdo(odo, newLast);
  return k != null ? { km: fmt(k), kmAuto: true } : { km: '', kmAuto: false };
}

/** Distinct station names (by norm), most recent first, spelled as in the latest fill. */
export function stationNames(fills: Fill[]): string[] {
  const seen = new Map<string, string>();
  for (const x of fills.slice().sort(byDate).reverse()) {
    const k = norm(x.station);
    if (k && !seen.has(k)) seen.set(k, x.station);
  }
  return [...seen.values()];
}

export function stationChips(fills: Fill[]): string[] {
  return stationNames(fills).slice(0, 6);
}

export type ResultTone = 'bad' | 'warn' | 'ok';

export type ResultSummary =
  | { title: string; kind: 'baseline' | 'pending' | 'nokm' | 'none' }
  | {
      title: string; kind: 'cycle'; fuel: Fuel; kmL: number; km: number; litres: number; rkm: number; pricePerL: number;
      /** false when the fuel changed during the cycle: it stays out of the averages. */
      pure: boolean;
      compare: { diff: number; refKmL: number; tone: ResultTone } | null;
    };

/** The saved-result card (v1 resultFor), as data. Only the saved fill's car counts. */
export function resultSummary(fills: Fill[], id: string, wasEdit: boolean): ResultSummary {
  const title = wasEdit ? 'Alterações salvas' : 'Abastecimento salvo';
  const me = fills.find((x) => x.id === id);
  if (!me) return { title, kind: 'none' };
  const a = analyze(fills.filter((x) => x.carId === me.carId));
  const f = a.fills.find((x) => x.id === id);
  if (!f) return { title, kind: 'none' };
  if (f.baseline) return { title, kind: 'baseline' };
  if (f.pending) return { title, kind: 'pending' };
  const c = f.cycle;
  if (!c) return { title, kind: 'none' };
  if (!c.ok || c.kmL == null || c.rkm == null) return { title, kind: 'nokm' };
  let compare: { diff: number; refKmL: number; tone: ResultTone } | null = null;
  const st = fuelStats(a.cycles)[c.fuel];
  if (c.pure && st && st.n > 1) {
    const r = sumC(a.cycles.filter((x) => x.valid && x.fuel === c.fuel && x.id !== c.id));
    if (r.kmL) {
      const diff = c.kmL / r.kmL - 1;
      compare = { diff, refKmL: r.kmL, tone: diff <= RESULT_BAD ? 'bad' : diff <= RESULT_WARN ? 'warn' : 'ok' };
    }
  }
  return {
    title, kind: 'cycle', fuel: c.fuel, kmL: c.kmL, km: c.km, litres: c.litres, rkm: c.rkm,
    pricePerL: c.cost / c.litres, pure: c.pure, compare,
  };
}
