/** pt-BR display helpers (as v1). */
export const nf = (n: number, d: number): string =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
export const brl = (n: number): string => 'R$ ' + nf(n, 2);
export const pctS = (n: number): string => (n >= 0 ? '+' : '−') + nf(Math.abs(n * 100), 1) + '%';
/** ISO YYYY-MM-DD → dd/mm/aaaa */
export const dmy = (d: string): string => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '');
/** A number back into an input, with a comma decimal. */
export const inputNum = (n: number): string => String(n).replace('.', ',');
