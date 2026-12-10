import { useRef } from 'react';
import { IonButton } from '@ionic/react';
import type { AppData, Car, Cycle, Fuel } from '../../domain/types';
import { activeCars, scopeCycles, scopeFills } from '../../domain/appdata';
import { fuelStats, monthly, sumC } from '../../domain/cycles';
import { FUELS, FUEL_COLOR } from '../../domain/fuels';
import { consumptionAlert, type ConsumptionAlert } from '../../domain/reports/alert';
import { forecast } from '../../domain/reports/forecast';
import { monthSummary } from '../../domain/reports/month';
import { useApp } from '../../state/AppContext';
import { Empty } from '../components/Empty';
import { Page } from '../components/Page';
import { StatCard } from '../components/StatCard';
import { BarChart } from '../components/charts/BarChart';
import { HBarChart } from '../components/charts/HBarChart';
import { LineChart } from '../components/charts/LineChart';
import { brl, dm, dmy, monthName, monthShort, nf, plural, todayISO } from '../format';

/** ▲/▼ with the percentage; spending more is red, less is green. */
export function Delta({ v }: { v: number | null }) {
  if (v == null) return <b>—</b>;
  const pct = nf(Math.abs(v * 100), 0) + '%';
  if (Math.abs(v) < 0.005) return <b>= {pct}</b>;
  return v > 0 ? <b className="delta-up">▲ {pct}</b> : <b className="delta-down">▼ {pct}</b>;
}

export default function Painel() {
  const { state } = useApp();
  const d = state.data;
  const all = state.scope === 'all';
  const fills = scopeFills(d, state.scope);
  const cycles = scopeCycles(d, state.scope);
  const today = todayISO();

  return (
    <Page title="Painel" picker>
      {!fills.length ? (
        <Empty title="Ainda sem abastecimentos">Registre o primeiro na aba Registrar. Com dois tanques cheios eu já calculo o km/L.</Empty>
      ) : (
        <>
          <Alerts d={d} cars={all ? activeCars(d) : activeCars(d).filter((c) => c.id === state.scope)} named={all} />
          <MonthCard d={d} scope={state.scope} today={today} />
          <ForecastCard d={d} scope={state.scope} today={today} />
          <Kpis d={d} scope={state.scope} />
          {!all && <FuelCharts cycles={cycles} />}
          <StatCard title="Gasto por mês (R$)">
            <BarChart ariaLabel="Gasto por mês"
              data={monthly(fills).slice(-8).map((m) => ({ label: monthShort(m.month), value: m.total, text: brl(m.total) }))} />
          </StatCard>
          <Excluded cycles={cycles} />
        </>
      )}
    </Page>
  );
}

/* ---------- D: consumption alert ---------- */

function Alerts({ d, cars, named }: { d: AppData; cars: Car[]; named: boolean }) {
  const { update } = useApp();
  const busy = useRef(false);
  const list = cars
    .map((car) => ({ car, alert: consumptionAlert(scopeCycles(d, car.id), d.dismissedAlert[car.id]) }))
    .filter((x): x is { car: Car; alert: ConsumptionAlert } => x.alert != null);

  const dismiss = async (carId: string, cycleId: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await update((cur) => ({ ...cur, dismissedAlert: { ...cur.dismissedAlert, [carId]: cycleId } }));
    } finally {
      busy.current = false;
    }
  };

  return (
    <>
      {list.map(({ car, alert }) => (
        <section key={car.id} className="app-card alert" role="status">
          <p>
            ⚠️ {named && <b>{car.icon} {car.name}: </b>}
            Os 2 últimos tanques de {alert.fuel.toLowerCase()} renderam {nf(alert.drop * 100, 0)}% menos que o normal
            ({nf(alert.recentKmL, 1)} km/L contra {nf(alert.avgKmL, 1)} km/L). Vale checar a calibragem dos pneus e a manutenção.
          </p>
          <IonButton size="small" fill="outline" color="dark" onClick={() => void dismiss(car.id, alert.lastCycleId)}>Dispensar</IonButton>
        </section>
      ))}
    </>
  );
}

/* ---------- A: month summary ---------- */

function MonthCard({ d, scope, today }: { d: AppData; scope: string; today: string }) {
  const month = today.slice(0, 7);
  const s = monthSummary(scopeFills(d, scope), scopeCycles(d, scope), month);
  const title = 'Gasto em ' + monthName(month).split(' de ')[0];
  if (!s.ok) return <Empty title={title}>{s.need}</Empty>;
  return (
    <StatCard title={title} value={brl(s.spend)}>
      {s.prevSpend != null && <div className="kv"><span>vs. mês anterior ({brl(s.prevSpend)})</span><Delta v={s.vsPrev} /></div>}
      {s.avgSpend != null && <div className="kv"><span>vs. média dos meses ({brl(s.avgSpend)})</span><Delta v={s.vsAvg} /></div>}
      <div className="kv"><span>Litros</span><b>{nf(s.litres, 1)} L</b></div>
      <div className="kv"><span>Km rodados</span><b>{nf(s.km, 0)} km</b></div>
      {scope !== 'all' && <div className="kv"><span>Consumo</span><b>{s.kmL != null ? nf(s.kmL, 1) + ' km/L' : '—'}</b></div>}
      <div className="kv"><span>Custo por km</span><b>{s.rkm != null ? brl(s.rkm) : '—'}</b></div>
    </StatCard>
  );
}

/* ---------- B: forecast ---------- */

function ForecastCard({ d, scope, today }: { d: AppData; scope: string; today: string }) {
  const f = forecast(scopeFills(d, scope), today);
  if (!f.ok) return <Empty title="Previsão">{f.need}</Empty>;
  return (
    <StatCard title="Previsão">
      <div className="kv"><span>Até o fim do mês</span><b>{brl(f.monthTotal)}</b></div>
      <div className="kv"><span>Até o fim do ano</span><b>{brl(f.yearTotal)}</b></div>
      {/* In "Todos" the interval between fills would mix cars. */}
      {scope !== 'all' && f.nextFill && (
        <p className="app-hint">
          {f.nextFill < today
            ? `Próximo abastecimento: provavelmente já devido (${dm(f.nextFill)})`
            : `Próximo abastecimento: por volta de ${dmy(f.nextFill)}`}
        </p>
      )}
    </StatCard>
  );
}

/* ---------- v1 KPIs ---------- */

function Kpis({ d, scope }: { d: AppData; scope: string }) {
  const fills = scopeFills(d, scope);
  const valid = scopeCycles(d, scope).filter((c) => c.valid);
  const tot = sumC(valid); // in "Todos": Σcost ÷ Σkm of each car's valid cycles
  const spent = fills.reduce((s, x) => s + x.total, 0);
  const litres = fills.reduce((s, x) => s + x.litres, 0);
  return (
    <>
      <div className="kpis">
        {scope !== 'all' && (
          <div className="kpi"><small>Km/L (média)</small><b>{tot.kmL ? nf(tot.kmL, 1) : '—'}</b><span>{plural(valid.length, 'tanque medido', 'tanques medidos')}</span></div>
        )}
        <div className="kpi"><small>Custo por km</small><b>{tot.rkm ? brl(tot.rkm) : '—'}</b><span>todos os combustíveis</span></div>
        <div className="kpi"><small>Gasto total</small><b>{brl(spent)}</b><span>{plural(fills.length, 'abastecimento', 'abastecimentos')}</span></div>
        <div className="kpi"><small>Litros</small><b>{nf(litres, 1)}</b><span>{nf(tot.km, 0)} km medidos</span></div>
      </div>
      {scope !== 'all' && !valid.length && (
        <StatCard title="Faltam dados para o km/L">
          <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14 }}>
            <li>Encha o tanque até desarmar e marque "tanque cheio".</li>
            <li>Rode até a reserva e encha de novo, informando os km rodados.</li>
            <li>Aí o km/L aparece aqui. Depois de uns 3 tanques por posto, o veredito dos postos fica confiável.</li>
          </ol>
        </StatCard>
      )}
    </>
  );
}

/* ---------- v1 per-car charts ---------- */

function FuelCharts({ cycles }: { cycles: Cycle[] }) {
  const valid = cycles.filter((c) => c.valid);
  if (!valid.length) return null;
  const fs = fuelStats(cycles);
  const present: Fuel[] = FUELS.filter((f) => fs[f].n > 0);
  return (
    <>
      <StatCard title="Km/L de cada tanque">
        <LineChart ariaLabel="Km por litro de cada tanque"
          xLabels={[dm(valid[0].date), dm(valid[valid.length - 1].date)]}
          refs={present.filter((f) => fs[f].n > 1).map((f) => ({ y: fs[f].kmL as number, color: FUEL_COLOR[f] }))}
          data={valid.map((c, i) => ({
            x: i, y: c.kmL as number, color: FUEL_COLOR[c.fuel],
            text: `${dmy(c.date)} · ${c.station || 'Sem posto'} · ${nf(c.kmL as number, 1)} km/L`,
          }))} />
        <div className="legend">
          {present.map((f) => (
            <span key={f}><span className="dot" style={{ background: FUEL_COLOR[f] }} />{f}{fs[f].n > 1 ? ' · média ' + nf(fs[f].kmL as number, 1) : ''}</span>
          ))}
        </div>
        {present.some((f) => fs[f].n > 1) && <p className="app-hint">Linhas tracejadas = média do combustível.</p>}
      </StatCard>
      <StatCard title="Rendimento por combustível (km/L)">
        <HBarChart ariaLabel="Km por litro por combustível"
          data={present.map((f) => ({ label: f + ' · ' + plural(fs[f].n, 'tanque', 'tanques'), value: fs[f].kmL as number, text: nf(fs[f].kmL as number, 1) + ' km/L', color: FUEL_COLOR[f] }))} />
      </StatCard>
      <StatCard title="Custo por km (R$)">
        <HBarChart ariaLabel="Custo por km por combustível"
          data={present.map((f) => ({ label: f, value: fs[f].rkm as number, text: brl(fs[f].rkm as number) + '/km', color: FUEL_COLOR[f] }))} />
        <p className="app-hint">Mostra qual combustível sai mais barato por quilômetro, já considerando o rendimento de cada um.</p>
      </StatCard>
    </>
  );
}

function Excluded({ cycles }: { cycles: Cycle[] }) {
  const ex = cycles.filter((c) => !c.valid).length;
  if (!ex) return null;
  return (
    <p className="app-hint" style={{ padding: '0 4px' }}>
      {ex} ciclo{ex === 1 ? '' : 's'} {ex === 1 ? 'ficou' : 'ficaram'} de fora das médias (troca de combustível ou km faltando).
    </p>
  );
}
