import { useState } from 'react';
import type { Period } from '../../../domain/period';
import { compareCars, type CarRow } from '../../../domain/reports/compareCars';
import { useApp } from '../../../state/AppContext';
import { Empty } from '../../components/Empty';
import { Page } from '../../components/Page';
import { StatCard } from '../../components/StatCard';
import { HBarChart } from '../../components/charts/HBarChart';
import { brl, nf, todayISO } from '../../format';
import { PeriodSeg } from './PriceHistory';

const label = (r: CarRow) => r.car.icon + ' ' + r.car.name;

function Bars({ rows, title, aria, get, fmt }: {
  rows: CarRow[]; title: string; aria: string; get(r: CarRow): number | null; fmt(n: number): string;
}) {
  const ok = rows.filter((r) => get(r) != null);
  if (!ok.length) return null;
  return (
    <StatCard title={title}>
      <HBarChart ariaLabel={aria}
        data={ok.map((r) => ({ label: label(r), value: get(r) as number, text: fmt(get(r) as number), color: r.car.color }))} />
      {ok.length < rows.length && <p className="app-hint">Carros sem tanque cheio medido no período ficam de fora.</p>}
    </StatCard>
  );
}

export default function CompareCars() {
  const { state } = useApp();
  const [period, setPeriod] = useState<Period>('6m');
  const r = compareCars(state.data, period, todayISO());
  return (
    <Page title="Comparar carros" back="/relatorios">
      <PeriodSeg value={period} onChange={setPeriod} />
      {!r.ok ? (
        <Empty title="Comparar carros">{r.need}</Empty>
      ) : (
        <>
          <Bars rows={r.rows} title="Custo por km" aria="Custo por km por carro" get={(x) => x.rkm} fmt={(n) => brl(n) + '/km'} />
          <StatCard title="Gasto total">
            <HBarChart ariaLabel="Gasto total por carro"
              data={r.rows.map((x) => ({ label: label(x), value: x.spend, text: brl(x.spend), color: x.car.color }))} />
            <div className="kv"><span>Somados</span><b>{brl(r.rows.reduce((a, x) => a + x.spend, 0))}</b></div>
          </StatCard>
          <Bars rows={r.rows} title="Km/L médio" aria="Km por litro por carro" get={(x) => x.kmL} fmt={(n) => nf(n, 1) + ' km/L'} />
          <Bars rows={r.rows} title="Litros" aria="Litros por carro" get={(x) => x.litres} fmt={(n) => nf(n, 1) + ' L'} />
        </>
      )}
    </Page>
  );
}
