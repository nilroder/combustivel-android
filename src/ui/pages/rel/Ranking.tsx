import { useState } from 'react';
import { useHistory } from 'react-router-dom';
import { scopeCycles, scopeFills } from '../../../domain/appdata';
import { FUEL_COLOR } from '../../../domain/fuels';
import { stationRanking } from '../../../domain/reports/ranking';
import type { Verdict } from '../../../domain/stations';
import { DEFAULTS } from '../../../domain/stations';
import { openExternal } from '../../../platform/platform';
import { useApp } from '../../../state/AppContext';
import { Empty } from '../../components/Empty';
import { Page } from '../../components/Page';
import { StatCard } from '../../components/StatCard';
import { HBarChart } from '../../components/charts/HBarChart';
import { brl, dm, nf, pctS, plural, todayISO } from '../../format';

const VLABEL: Record<Verdict, string> = { suspeito: 'Suspeito', atencao: 'Atenção', ok: 'OK', poucos: 'Poucos dados', semref: 'Sem comparação' };
const VCOLOR: Record<Verdict, string> = {
  suspeito: 'var(--app-bad)', atencao: 'var(--fuel-gasolina)', ok: 'var(--app-ok)', poucos: 'var(--app-mute)', semref: 'var(--app-mute)',
};

export default function Ranking() {
  const { state } = useApp();
  const history = useHistory();
  const d = state.data;
  const o = { ...DEFAULTS, ...d.settings };
  const [sort, setSort] = useState<'price' | 'yield'>('price');
  // In "Todos" cycles of different cars would be compared, so only prices are shown there.
  const all = state.scope === 'all';
  const rows = stationRanking(scopeFills(d, state.scope), scopeCycles(d, state.scope), o, todayISO(), all ? 'price' : sort);
  const withDiff = all ? [] : rows.filter((s) => s.diff != null);

  return (
    <Page title="Ranking de postos" picker back="/relatorios">
      {!rows.length ? (
        <Empty title="Nenhum posto ainda">Registre abastecimentos com o nome do posto. Cada posto é comparado com os outros do mesmo combustível.</Empty>
      ) : (
        <>
          {all ? (
            <div className="app-msg">Escolha um carro para ver o rendimento e o veredito de cada posto. Em Todos, os postos aparecem do mais barato ao mais caro.</div>
          ) : (
            <div className="seg" role="group" aria-label="Ordenar por" style={{ marginBottom: 12 }}>
              <button type="button" aria-pressed={sort === 'price'} onClick={() => setSort('price')}>Mais barato</button>
              <button type="button" aria-pressed={sort === 'yield'} onClick={() => setSort('yield')}>Rendimento</button>
            </div>
          )}
          {withDiff.length > 0 && (
            <StatCard title="Km/L de cada posto vs. os outros">
              <HBarChart ariaLabel="Diferença de rendimento por posto"
                refs={[-o.warn / 100, -o.suspect / 100]} refLabel={(v) => nf(v * 100, 0) + '%'}
                data={withDiff.map((s) => ({ label: s.name + ' · ' + s.fuel, value: s.diff as number, text: pctS(s.diff as number), color: VCOLOR[s.verdict] }))} />
              <p className="app-hint">Barra para a esquerda = o carro rendeu menos nesse posto do que nos demais. Linhas tracejadas: limites de Atenção e Suspeito.</p>
            </StatCard>
          )}
          {rows.map((s) => (
            <section key={s.key + '|' + s.fuel} className="app-card">
              <div className="sc-head">
                <div>
                  <b>{s.name}</b>
                  <div className="app-hint" style={{ margin: 0 }}>
                    <span className="dot" style={{ background: FUEL_COLOR[s.fuel] }} />{s.fuel} · última visita {dm(s.last)}
                  </div>
                </div>
                {!all && <span className={'badge b-' + s.verdict}>{VLABEL[s.verdict]}</span>}
              </div>
              <div className="sc-nums">
                <div><small>Preço (12 meses)</small><b>{s.price12m != null ? brl(s.price12m) : '—'}</b></div>
                {!all && <div><small>Km/L no posto</small><b>{s.kmL ? nf(s.kmL, 1) : '—'}</b></div>}
                {!all && <div><small>vs. outros postos</small><b>{s.diff != null ? pctS(s.diff) : '—'}</b></div>}
              </div>
              <p className="app-hint">{plural(s.visits12m, 'visita', 'visitas')} nos últimos 12 meses.</p>
              {!all && s.cyc < o.minCycles && (
                <>
                  <div className="bar"><i style={{ width: Math.min(100, (s.cyc / o.minCycles) * 100) + '%' }} /></div>
                  <p className="app-hint">{s.cyc} de {o.minCycles} tanques cheios medidos para opinar.</p>
                </>
              )}
              {!all && s.verdict === 'semref' && (
                <p className="app-hint">Preciso de pelo menos 2 tanques medidos em outro posto com o mesmo combustível para comparar.</p>
              )}
              {!all && s.margin != null && s.diff != null && s.cyc >= o.minCycles && (
                <p className="app-hint">
                  Margem de erro estimada: ±{nf(s.margin * 100, 1)}%.{' '}
                  {Math.abs(s.diff) < s.margin ? 'A diferença está dentro da margem, pode ser acaso.' : 'A diferença é maior que a margem.'}
                </p>
              )}
              {s.lat != null && s.lng != null && (
                <p className="app-hint">
                  <button type="button" className="link-btn"
                    onClick={() => void openExternal(`https://www.google.com/maps?q=${s.lat},${s.lng}`)}>Ver no mapa</button>
                </p>
              )}
            </section>
          ))}
        </>
      )}
      {!all && <StatCard title="Como o veredito é calculado">
        <p style={{ margin: 0, fontSize: 14 }}>
          Para cada posto uso só tanques cheios seguidos (da reserva até a reserva) com o mesmo combustível. O km/L do posto é comparado
          com o km/L dos outros postos no mesmo combustível. Se o posto estiver {nf(o.warn, 0)}% abaixo, fica em Atenção; {nf(o.suspect, 0)}% abaixo,
          Suspeito. Só opino com {o.minCycles} tanques ou mais. O preço médio considera os abastecimentos dos últimos 12 meses.
        </p>
        <p className="app-hint">
          <button type="button" className="link-btn" onClick={() => history.push('/ajustes')}>Ajustar critérios em Ajustes</button>
        </p>
      </StatCard>}
    </Page>
  );
}
