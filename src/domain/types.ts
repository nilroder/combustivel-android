export type Fuel = 'Álcool' | 'Gasolina' | 'Gasolina Aditivada';

export interface Fill {
  id: string;
  carId: string;
  date: string;
  createdAt: number;
  station: string;
  fuel: Fuel;
  litres: number;
  total: number;
  km: number;
  full: boolean;
  odo?: number;
  lat?: number;
  lng?: number;
  acc?: number;
}

export interface Cycle {
  id: string;
  date: string;
  station: string;
  key: string;
  fuel: Fuel;
  km: number;
  litres: number;
  cost: number;
  n: number;
  ok: boolean;
  pure: boolean;
  single: boolean;
  kmL: number | null;
  rkm: number | null;
  valid: boolean;
}

export type AnalyzedFill = Fill & { cycle: Cycle | null; pending: boolean; baseline: boolean };

export interface Settings {
  minCycles: number;
  suspect: number;
  warn: number;
}
