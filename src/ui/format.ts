/** pt-BR display helpers (as v1). */
export const nf = (n: number, d: number): string =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
export const brl = (n: number): string => 'R$ ' + nf(n, 2);
export const pctS = (n: number): string => (n >= 0 ? '+' : '−') + nf(Math.abs(n * 100), 1) + '%';
/** ISO YYYY-MM-DD → dd/mm/aaaa */
export const dmy = (d: string): string => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '');
/** A number back into an input, with a comma decimal. */
export const inputNum = (n: number): string => String(n).replace('.', ',');
/** Today as a local ISO date. */
export const todayISO = (): string => new Date().toLocaleDateString('sv-SE');
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** 'YYYY-MM' → 'julho de 2026' */
export const monthName = (key: string): string => MONTHS[Number(key.slice(5, 7)) - 1] + ' de ' + key.slice(0, 4);
/** 'YYYY-MM' → 'jul/26' (v1 chart label) */
export const monthShort = (key: string): string => MONTHS[Number(key.slice(5, 7)) - 1].slice(0, 3) + '/' + key.slice(2, 4);
/** ISO → dd/mm */
export const dm = (d: string): string => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '');
/** "1 tanque" / "2 tanques" */
export const plural = (n: number, one: string, many: string): string => n + ' ' + (n === 1 ? one : many);
