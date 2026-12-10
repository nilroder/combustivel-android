import type { Cycle, Fill, Fuel } from '../types';
import { byDate } from '../fuels';
import { sumC } from '../cycles';
import { FUEL_TIE, GENERIC_RATIO } from '../thresholds';

export type FuelChoice =
  | { ok: false; need: string }
  | {
      ok: true;
      mode: 'real' | 'generic';
      ratio: number;
      kmLAlc: number | null;
      kmLGas: number | null;
      rkmAlc: number | null;
      rkmGas: number | null;
      best: 'Álcool' | 'Gasolina' | 'empate';
      breakEvenAlc: number;
      tankDiff: number | null;
      gasFuel: 'Gasolina' | 'Gasolina Aditivada';
    };

/** R$/L of the latest fill of each fuel. */
export function lastPrices(fills: Fill[]): Partial<Record<Fuel, number>> {
  const out: Partial<Record<Fuel, number>> = {};
  for (const x of fills.slice().sort(byDate)) {
    if (x.litres > 0) out[x.fuel] = x.total / x.litres;
  }
  return out;
}

const kmLOf = (cycles: Cycle[], fuel: Fuel): number | null =>
  sumC(cycles.filter((c) => c.valid && c.fuel === fuel)).kmL;

const okPrice = (p: number | null): p is number => p != null && Number.isFinite(p) && p > 0;

export function fuelChoice(cycles: Cycle[], priceAlc: number | null, priceGas: number | null, tankL: number | null): FuelChoice {
  if (!okPrice(priceAlc) || !okPrice(priceGas)) return { ok: false, need: 'Informe os dois preços.' };
  const kmLAlc = kmLOf(cycles, 'Álcool');
  const gasolina = kmLOf(cycles, 'Gasolina');
  const gasFuel: 'Gasolina' | 'Gasolina Aditivada' = gasolina != null ? 'Gasolina' : 'Gasolina Aditivada';
  const kmLGas = gasolina != null ? gasolina : kmLOf(cycles, 'Gasolina Aditivada');
  if (kmLAlc == null || kmLGas == null) {
    const r = priceAlc / priceGas;
    const best = Math.abs(r - GENERIC_RATIO) / GENERIC_RATIO < FUEL_TIE ? 'empate' : r < GENERIC_RATIO ? 'Álcool' : 'Gasolina';
    return {
      ok: true, mode: 'generic', ratio: GENERIC_RATIO, kmLAlc: null, kmLGas: null, rkmAlc: null, rkmGas: null,
      best, breakEvenAlc: priceGas * GENERIC_RATIO, tankDiff: null, gasFuel: 'Gasolina',
    };
  }
  const ratio = kmLAlc / kmLGas;
  const rkmAlc = priceAlc / kmLAlc;
  const rkmGas = priceGas / kmLGas;
  const best = Math.abs(rkmAlc - rkmGas) / Math.min(rkmAlc, rkmGas) < FUEL_TIE ? 'empate' : rkmAlc < rkmGas ? 'Álcool' : 'Gasolina';
  const betterKmL = rkmGas < rkmAlc ? kmLGas : kmLAlc;
  const tankDiff = tankL ? Math.abs(rkmAlc - rkmGas) * (tankL * betterKmL) : null;
  return { ok: true, mode: 'real', ratio, kmLAlc, kmLGas, rkmAlc, rkmGas, best, breakEvenAlc: priceGas * ratio, tankDiff, gasFuel };
}
