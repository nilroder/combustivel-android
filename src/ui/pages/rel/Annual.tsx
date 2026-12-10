import { useRef, useState } from 'react';
import { IonButton } from '@ionic/react';
import { scopeCycles, scopeFills } from '../../../domain/appdata';
import { annualSummary, annualText, availableYears } from '../../../domain/reports/annual';
import { shareImage, shareText } from '../../../platform/platform';
import { useApp } from '../../../state/AppContext';
import { annualSvg, svgToPngBase64 } from '../../annualImage';
import { Empty } from '../../components/Empty';
import { Page } from '../../components/Page';
import { StatCard } from '../../components/StatCard';
import { brl, monthName, nf, plural, todayISO } from '../../format';

export const IMAGE_FAIL = 'Não consegui gerar a imagem; compartilhei o resumo em texto.';
const SHARE_FAIL = 'Não consegui compartilhar o resumo.';

export default function Annual() {
  const { state } = useApp();
  const d = state.data;
  const all = state.scope === 'all';
  const car = d.cars.find((c) => c.id === state.scope);
  const label = all ? 'Todos os carros' : (car ? car.icon + ' ' + car.name : '');
  const fills = scopeFills(d, state.scope);
  const years = availableYears(fills);
  const thisYear = Number(todayISO().slice(0, 4));
  const [picked, setPicked] = useState<number | null>(null);
  const year = picked != null && years.includes(picked) ? picked : (years.includes(thisYear) ? thisYear : years[0] ?? thisYear);
  const raw = annualSummary(fills, scopeCycles(d, state.scope), year);
  // "Todos" never shows a km/L mixed across cars.
  const s = raw.ok && all ? { ...raw, kmL: null } : raw;
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const sharing = useRef(false);

  const share = async () => {
    if (!s.ok || sharing.current) return;
    sharing.current = true;
    setBusy(true);
    setMsg('');
    try {
      try {
        const dark = matchMedia('(prefers-color-scheme: dark)').matches;
        const png = await svgToPngBase64(annualSvg(s, label, dark));
        const r = await shareImage(`resumo-combustivel-${s.year}.png`, png);
        if (r.ok || r.reason === 'cancel') return;
      } catch { /* fall back to text below */ }
      const t = await shareText(`Resumo ${s.year}`, annualText(s, label));
      if (t.ok) setMsg(IMAGE_FAIL);
      else if (t.reason !== 'cancel') setMsg(SHARE_FAIL);
    } finally {
      sharing.current = false;
      setBusy(false);
    }
  };

  return (
    <Page title="Resumo do ano" picker back="/relatorios">
      {years.length > 0 && (
        <>
          <label className="field-label" htmlFor="ano" style={{ marginTop: 0 }}>Ano</label>
          <select id="ano" className="app-input" style={{ marginBottom: 12 }} value={year}
            onChange={(e) => { setPicked(Number(e.target.value)); setMsg(''); }}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </>
      )}
      {!s.ok ? (
        <Empty title={`Resumo ${year}`}>{s.need}</Empty>
      ) : (
        <StatCard title={`Resumo ${s.year} · ${label}`} value={brl(s.spend)} sub="gasto total">
          <div style={{ marginTop: 10 }}>
            <div className="kv"><span>Litros</span><b>{nf(s.litres, 1)} L</b></div>
            <div className="kv"><span>Km rodados</span><b>{nf(s.km, 0)} km</b></div>
            {s.kmL != null && <div className="kv"><span>Consumo médio</span><b>{nf(s.kmL, 1)} km/L</b></div>}
            <div className="kv"><span>Preço médio do litro</span><b>{brl(s.avgPpl)}</b></div>
            <div className="kv"><span>Mês mais caro</span><b>{monthName(s.topMonth.month)} ({brl(s.topMonth.spend)})</b></div>
            {s.topStation && (
              <div className="kv"><span>Posto mais usado</span><b>{s.topStation.name} ({plural(s.topStation.visits, 'visita', 'visitas')})</b></div>
            )}
          </div>
          <IonButton expand="block" style={{ marginTop: 12 }} disabled={busy} onClick={() => void share()}>Compartilhar imagem</IonButton>
          {msg && <div className="app-msg warn" role="status" style={{ marginTop: 10, marginBottom: 0 }}>{msg}</div>}
        </StatCard>
      )}
    </Page>
  );
}
