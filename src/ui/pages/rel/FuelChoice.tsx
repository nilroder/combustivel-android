import { useState } from 'react';
import type { Fuel } from '../../../domain/types';
import { scopeCycles, scopeFills } from '../../../domain/appdata';
import { parseNum } from '../../../domain/fuels';
import { fuelChoice, lastPrices } from '../../../domain/reports/fuelChoice';
import { useApp } from '../../../state/AppContext';
import { Empty } from '../../components/Empty';
import { Page } from '../../components/Page';
import { StatCard } from '../../components/StatCard';
import { brl, inputNum, nf } from '../../format';

const priceText = (n: number | undefined) => (n != null ? inputNum(Math.round(n * 100) / 100) : '');

/** Why the comparison doesn't apply to this car, or null when it does. */
function notApplicable(fuels: Fuel[]): string | null {
  if (!fuels.includes('Álcool')) return 'Este carro não usa álcool.';
  if (!fuels.includes('Gasolina') && !fuels.includes('Gasolina Aditivada')) return 'Este carro não usa gasolina.';
  return null;
}

export default function FuelChoice() {
  const { state } = useApp();
  const car = state.scope === 'all' ? undefined : state.data.cars.find((c) => c.id === state.scope);
  const na = car ? notApplicable(car.fuels) : null;
  return (
    <Page title="Álcool ou gasolina?" picker back="/relatorios">
      {!car
        ? <Empty title="Escolha um carro">A conta usa o consumo real de um carro. Escolha o carro no topo da tela.</Empty>
        : na
          ? <Empty title={na}>A comparação entre álcool e gasolina só vale para carros que aceitam os dois. Os combustíveis do carro ficam em Ajustes.</Empty>
          : <Calc key={car.id} carId={car.id} />}
    </Page>
  );
}

function Calc({ carId }: { carId: string }) {
  const { state } = useApp();
  const d = state.data;
  const car = d.cars.find((c) => c.id === carId);
  const fills = scopeFills(d, carId);
  const cycles = scopeCycles(d, carId);
  // Which gasoline the car's real km/L comes from (prices don't matter for that).
  const probe = fuelChoice(cycles, 1, 1, null);
  const gasFuel: Fuel = probe.ok && probe.mode === 'real' ? probe.gasFuel
    : car && !car.fuels.includes('Gasolina') ? 'Gasolina Aditivada' : 'Gasolina';
  const [alc, setAlc] = useState(() => priceText(lastPrices(fills)['Álcool']));
  const [gas, setGas] = useState(() => {
    const p = lastPrices(fills);
    return priceText(p[gasFuel] ?? p['Gasolina'] ?? p['Gasolina Aditivada']);
  });
  const r = fuelChoice(cycles, parseNum(alc), parseNum(gas), car?.tankL ?? null);

  return (
    <>
      <StatCard title="Preço hoje na bomba (R$/L)">
        <div className="app-grid2">
          <div>
            <label className="field-label" htmlFor="pAlc" style={{ marginTop: 0 }}>Álcool</label>
            <input id="pAlc" className="app-input" inputMode="decimal" value={alc} onChange={(e) => setAlc(e.target.value)} placeholder="0,00" />
          </div>
          <div>
            <label className="field-label" htmlFor="pGas" style={{ marginTop: 0 }}>{gasFuel}</label>
            <input id="pGas" className="app-input" inputMode="decimal" value={gas} onChange={(e) => setGas(e.target.value)} placeholder="0,00" />
          </div>
        </div>
        <p className="app-hint">Preenchi com o último preço que você pagou. Troque pelo preço de hoje.</p>
      </StatCard>
      {!r.ok ? (
        <Empty title="Álcool ou gasolina?">{r.need}</Empty>
      ) : r.mode === 'generic' ? (
        <StatCard title="Pela regra dos 70%">
          <div className="app-msg warn">
            Ainda não tenho um tanque medido com cada combustível neste carro, então usei a regra genérica: o álcool compensa até 70% do preço da gasolina.
          </div>
          <div className="kv"><span>Álcool custa</span><b>{nf((parseNum(alc) as number) / (parseNum(gas) as number) * 100, 0)}% da gasolina</b></div>
          <Verdict r={r} tankL={car?.tankL ?? null} />
        </StatCard>
      ) : (
        <StatCard title="No seu carro">
          <div className="kv"><span>Álcool</span><span>{nf(r.kmLAlc as number, 1)} km/L → <b>{brl(r.rkmAlc as number)}/km</b></span></div>
          <div className="kv"><span>{r.gasFuel}</span><span>{nf(r.kmLGas as number, 1)} km/L → <b>{brl(r.rkmGas as number)}/km</b></span></div>
          <div className="kv"><span>Seu ponto de troca</span><b>{nf(r.ratio * 100, 0)}%</b></div>
          <Verdict r={r} tankL={car?.tankL ?? null} />
        </StatCard>
      )}
    </>
  );
}

function Verdict({ r, tankL }: { r: Extract<ReturnType<typeof fuelChoice>, { ok: true }>; tankL: number | null }) {
  const head = r.best === 'empate' ? 'Empate técnico.' : r.best === 'Álcool' ? 'O álcool compensa.' : `A ${r.gasFuel.toLowerCase()} compensa.`;
  const limit = r.best === 'Álcool'
    ? ` Ele continua compensando até ${brl(r.breakEvenAlc)}.`
    : ` Abaixo de ${brl(r.breakEvenAlc)} o álcool passa a compensar.`;
  const tank = r.tankDiff != null && tankL ? ` Num tanque de ${nf(tankL, 0)} L a diferença é ~${brl(r.tankDiff)}.` : '';
  return <div className="app-msg ok" style={{ marginTop: 10, marginBottom: 0 }}>✅ {head}{limit}{tank}</div>;
}
