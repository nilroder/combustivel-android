import { useState } from 'react';
import { scopeFills } from '../../../domain/appdata';
import { FUEL_COLOR } from '../../../domain/fuels';
import { daysBetween, type Period } from '../../../domain/period';
import { priceHistory } from '../../../domain/reports/priceHistory';
import { useApp } from '../../../state/AppContext';
import { Empty } from '../../components/Empty';
import { Page } from '../../components/Page';
import { StatCard } from '../../components/StatCard';
import { LineChart } from '../../components/charts/LineChart';
import { brl, dmy, todayISO } from '../../format';

const PERIODS: [Period, string][] = [['6m', '6 meses'], ['12m', '12 meses'], ['all', 'Tudo']];

/** 6 meses / 12 meses / Tudo segment. */
export function PeriodSeg({ value, onChange }: { value: Period; onChange(p: Period): void }) {
  return (
    <div className="seg" role="group" aria-label="Período" style={{ marginBottom: 12 }}>
      {PERIODS.map(([p, label]) => (
        <button key={p} type="button" aria-pressed={value === p} onClick={() => onChange(p)}>{label}</button>
      ))}
    </div>
  );
}

export default function PriceHistory() {
  const { state } = useApp();
  const [period, setPeriod] = useState<Period>('12m');
  const r = priceHistory(scopeFills(state.data, state.scope), period, todayISO());
  let body;
  if (!r.ok) body = <Empty title="Evolução do preço do litro">{r.need}</Empty>;
  else {
    const dates = r.series.flatMap((s) => s.points.map((p) => p.date)).sort();
    const first = dates[0];
    body = (
      <StatCard title="Preço pago por litro (R$)">
        <LineChart ariaLabel="Preço do litro ao longo do tempo" lines
          xLabels={[dmy(first), dmy(dates[dates.length - 1])]}
          data={r.series.flatMap((s) => s.points.map((p) => ({
            x: daysBetween(first, p.date), y: p.ppl, color: FUEL_COLOR[s.fuel], series: s.fuel,
            text: `${dmy(p.date)} · ${s.fuel} · ${brl(p.ppl)}/L`,
          })))} />
        <div className="legend">
          {r.series.map((s) => (
            <span key={s.fuel}>
              <span className="dot" style={{ background: FUEL_COLOR[s.fuel] }} />
              {s.fuel} · último {brl(s.points[s.points.length - 1].ppl)}
            </span>
          ))}
        </div>
      </StatCard>
    );
  }
  return (
    <Page title="Preço do litro" picker back="/relatorios">
      <PeriodSeg value={period} onChange={setPeriod} />
      {body}
    </Page>
  );
}
