export type Period = '6m' | '12m' | 'all';

const MS_DAY = 86400000;
const utc = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d); };
const pad = (n: number) => String(n).padStart(2, '0');

export const monthKey = (iso: string): string => iso.slice(0, 7);

export function addMonths(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}

export function daysInMonth(key: string): number {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Whole days from isoA to isoB (negative when B is earlier). Calendar-based, immune to DST. */
export const daysBetween = (isoA: string, isoB: string): number => Math.round((utc(isoB) - utc(isoA)) / MS_DAY);

export function addDays(iso: string, n: number): string {
  const t = new Date(utc(iso) + n * MS_DAY);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

export function periodStart(period: Period, today: string): string | null {
  if (period === 'all') return null;
  const key = addMonths(monthKey(today), period === '6m' ? -6 : -12);
  const day = Math.min(Number(today.slice(8, 10)), daysInMonth(key));
  return `${key}-${pad(day)}`;
}
