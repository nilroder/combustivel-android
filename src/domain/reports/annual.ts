import type { Cycle, Fill } from '../types';
import { norm } from '../fuels';
import { sumC } from '../cycles';

export interface AnnualSummary {
  ok: true;
  year: number;
  spend: number;
  litres: number;
  km: number;
  kmL: number | null;
  avgPpl: number;
  topMonth: { month: string; spend: number };
  topStation: { name: string; visits: number } | null;
}

const yearOf = (iso: string) => Number(iso.slice(0, 4));

export function availableYears(fills: Fill[]): number[] {
  return [...new Set(fills.map((x) => yearOf(x.date)).filter((y) => Number.isFinite(y)))].sort((a, b) => b - a);
}

export function annualSummary(fills: Fill[], cycles: Cycle[], year: number): AnnualSummary | { ok: false; need: string } {
  const ys = fills.filter((x) => yearOf(x.date) === year);
  if (ys.length === 0) return { ok: false, need: 'Nenhum abastecimento neste ano.' };
  const spend = ys.reduce((a, x) => a + x.total, 0);
  const litres = ys.reduce((a, x) => a + x.litres, 0);
  const km = ys.reduce((a, x) => a + x.km, 0);
  const kmL = sumC(cycles.filter((c) => c.valid && yearOf(c.date) === year)).kmL;
  const months = new Map<string, number>();
  for (const x of ys) { const k = x.date.slice(0, 7); months.set(k, (months.get(k) || 0) + x.total); }
  let topMonth = { month: '', spend: -Infinity };
  for (const [month, s] of [...months.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (s > topMonth.spend) topMonth = { month, spend: s };
  }
  const st = new Map<string, { name: string; visits: number; last: string }>();
  for (const x of ys) {
    const k = norm(x.station);
    if (!k) continue;
    const g = st.get(k) || { name: x.station, visits: 0, last: '' };
    g.visits++;
    if (x.date >= g.last) { g.last = x.date; g.name = x.station; }
    st.set(k, g);
  }
  let top: { name: string; visits: number; last: string } | null = null;
  for (const g of st.values()) {
    if (!top || g.visits > top.visits || (g.visits === top.visits && g.last > top.last)) top = g;
  }
  return {
    ok: true, year, spend, litres, km, kmL, avgPpl: litres > 0 ? spend / litres : 0, topMonth,
    topStation: top ? { name: top.name, visits: top.visits } : null,
  };
}

const money = (n: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n).replace(/\s/g, ' ');
const num = (n: number, d: number) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);

export function annualText(s: AnnualSummary, label: string): string {
  const [y, m] = s.topMonth.month.split('-');
  const lines = [
    `Resumo ${s.year} · ${label}`,
    `Gasto total: ${money(s.spend)}`,
    `Litros: ${num(s.litres, 1)} L`,
    `Distância: ${num(s.km, 0)} km`,
  ];
  if (s.kmL != null) lines.push(`Consumo médio: ${num(s.kmL, 1)} km/L`);
  lines.push(`Preço médio: ${money(s.avgPpl)}/L`);
  lines.push(`Mês mais caro: ${m}/${y} (${money(s.topMonth.spend)})`);
  if (s.topStation) lines.push(`Posto mais visitado: ${s.topStation.name} (${s.topStation.visits} visitas)`);
  return lines.join('\n');
}
