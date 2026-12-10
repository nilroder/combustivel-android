import { useHistory } from 'react-router-dom';
import type { AnalyzedFill, AppData, Scope } from '../../domain/types';
import { scopeFills } from '../../domain/appdata';
import { analyze } from '../../domain/cycles';
import { FUEL_COLOR, byDate } from '../../domain/fuels';
import { useApp } from '../../state/AppContext';
import { Empty } from '../components/Empty';
import { Page } from '../components/Page';
import { brl, dmy, nf } from '../format';

/** The scope's fills, newest first. Cycles are computed per car, so "Todos" never mixes cars in one cycle. */
function rows(d: AppData, scope: Scope): AnalyzedFill[] {
  const fills = scopeFills(d, scope);
  const carIds = [...new Set(fills.map((f) => f.carId))];
  return carIds.flatMap((id) => analyze(fills.filter((f) => f.carId === id)).fills).sort(byDate).reverse();
}

function kmLText(f: AnalyzedFill): string {
  if (f.cycle && f.cycle.ok && f.cycle.kmL != null) return nf(f.cycle.kmL, 1) + ' km/L' + (f.cycle.valid ? '' : ' ⚠');
  if (f.baseline) return 'ponto de partida';
  if (f.pending) return 'parcial';
  return '';
}

export default function Historico() {
  const { state, setEditingId } = useApp();
  const history = useHistory();
  const list = rows(state.data, state.scope);
  const all = state.scope === 'all';
  const carOf = (id: string) => state.data.cars.find((c) => c.id === id);

  const edit = (id: string) => {
    setEditingId(id);
    history.push('/registrar');
  };

  return (
    <Page title="Histórico" picker>
      {!list.length ? (
        <Empty title="Histórico vazio">Os abastecimentos que você registrar aparecem aqui.</Empty>
      ) : (
        <>
          <section className="app-card">
            {list.map((f) => {
              const car = all ? carOf(f.carId) : undefined;
              const kml = kmLText(f);
              return (
                <button key={f.id} type="button" className="item" onClick={() => edit(f.id)}>
                  <div className="a">
                    <b>
                      {car && <span title={car.name} aria-label={car.name}>{car.icon} </span>}
                      {f.station || 'Sem posto'}
                    </b>
                    <small>
                      <span className="dot" style={{ background: FUEL_COLOR[f.fuel] }} />
                      {f.fuel} · {dmy(f.date)} · {nf(f.litres, 1)} L{f.km > 0 ? ' · ' + nf(f.km, 0) + ' km' : ''}{f.lat != null ? ' · 📍' : ''}
                    </small>
                  </div>
                  <div className="r">
                    <b>{brl(f.total)}</b>
                    {kml && <small>{kml}</small>}
                  </div>
                </button>
              );
            })}
          </section>
          <p className="app-hint" style={{ padding: '0 4px' }}>
            Toque em um item para editar ou excluir. ⚠ = ciclo fora das médias (troca de combustível ou km faltando).
          </p>
        </>
      )}
    </Page>
  );
}
