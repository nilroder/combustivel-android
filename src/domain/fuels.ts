import type { Fuel } from './types';

export const FUELS: Fuel[] = ['Álcool', 'Gasolina', 'Gasolina Aditivada'];

export const FUEL_COLOR: Record<Fuel, string> = {
  'Álcool': 'var(--fuel-alcool)',
  'Gasolina': 'var(--fuel-gasolina)',
  'Gasolina Aditivada': 'var(--fuel-aditivada)',
};

export function norm(s: unknown): string {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function parseNum(s: unknown): number | null {
  if (s == null) return null;
  let t = String(s).trim().replace(/\s|R\$/g, '');
  if (!t) return null;
  if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(t);
  return isFinite(n) ? n : null;
}

export function byDate(a: { date: string; createdAt?: number }, b: { date: string; createdAt?: number }): number {
  return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0);
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
