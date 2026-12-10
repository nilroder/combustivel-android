import { useEffect, useRef, useState, type ReactNode } from 'react';
import { IonButton, IonToggle, useIonViewWillLeave } from '@ionic/react';
import type { AppData, Car, Fill, Fuel, Scope } from '../../domain/types';
import { activeCars, deleteFill, upsertFill } from '../../domain/appdata';
import { checkDraft, lastOdo } from '../../domain/draft';
import { nearestStation } from '../../domain/stations';
import { FUELS, FUEL_COLOR, norm, parseNum, uid } from '../../domain/fuels';
import { NEAR_STATION_M } from '../../domain/thresholds';
import { geoMessage, getPosition, openExternal } from '../../platform/platform';
import { SAVE_FAIL, useApp } from '../../state/AppContext';
import { LoadNotices, Page } from '../components/Page';
import { brl, dmy, inputNum, nf, pctS } from '../format';
import { kmAfterCarChange, kmFromOdo, resultSummary, stationChips, stationNames, validateDraft, type DraftFields, type ResultSummary } from './registrarLogic';

const todayISO = () => new Date().toLocaleDateString('sv-SE');
const MAPS_URL = 'https://www.google.com/maps/search/posto+de+combust%C3%ADvel';

interface Form {
  carId: string; station: string; fuel: Fuel; litres: string; total: string; km: string; odo: string; date: string; full: boolean;
}
interface Loc { lat: number; lng: number; acc: number }
type Msgs = { kind: 'bad' | 'warn'; list: string[]; force?: boolean } | null;
type LocMsg = { kind: '' | 'warn' | 'ok'; body: ReactNode } | null;
type Result = ResultSummary | { title: string; kind: 'deleted' } | null;

/** The active car, or the first active car when the scope is "Todos". */
function defaultCarId(d: AppData, scope: Scope): string {
  const cars = activeCars(d);
  return cars.find((c) => c.id === scope)?.id ?? cars.find((c) => c.id === d.activeCarId)?.id ?? cars[0]?.id ?? d.activeCarId;
}
function defaultFuel(d: AppData, car: Car | undefined): Fuel {
  const fuels = car?.fuels.length ? car.fuels : FUELS;
  const lf = car ? d.lastFuel[car.id] : undefined;
  return lf && fuels.includes(lf) ? lf : fuels[0];
}
function blankForm(d: AppData, carId: string, fuel?: Fuel): Form {
  const car = d.cars.find((c) => c.id === carId);
  return { carId, station: '', fuel: fuel ?? defaultFuel(d, car), litres: '', total: '', km: '', odo: '', date: todayISO(), full: true };
}

export default function Registrar() {
  const { state, update, editingId, setEditingId } = useApp();
  const data = state.data;
  const contentRef = useRef<HTMLIonContentElement>(null);

  const [form, setForm] = useState<Form>(() => blankForm(data, defaultCarId(data, state.scope)));
  const [loc, setLoc] = useState<Loc | null>(null);
  const [kmAuto, setKmAuto] = useState(false);
  const [msgs, setMsgs] = useState<Msgs>(null);
  const [locMsg, setLocMsg] = useState<LocMsg>(null);
  const [result, setResult] = useState<Result>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const saving = useRef(false);
  const locating = useRef(false);
  const warnSig = useRef<string | null>(null);
  const wasEditing = useRef(false);

  const resetForm = (carId: string, fuel?: Fuel) => {
    setForm(blankForm(state.data, carId, fuel));
    setLoc(null); setKmAuto(false); setMsgs(null); setLocMsg(null); setConfirmDel(false);
    warnSig.current = null;
  };

  // Not editing: the form follows the active car (and its last fuel) once the data loads or the scope changes.
  useEffect(() => {
    if (state.status !== 'ready' || editingId) return;
    const carId = defaultCarId(state.data, state.scope);
    setForm((f) => {
      const same = f.carId === carId;
      const r = same ? { km: f.km, kmAuto } : kmAfterCarChange(kmAuto, f.km, parseNum(f.odo), lastOdo(state.data.fills.filter((x) => x.carId === carId)), inputNum);
      if (r.kmAuto !== kmAuto) setKmAuto(r.kmAuto);
      return { ...f, carId, km: r.km, fuel: defaultFuel(state.data, state.data.cars.find((c) => c.id === carId)) };
    });
  }, [state.status, state.scope]);

  // Start or end an edit (from Histórico, the back button, Cancelar, save or delete).
  useEffect(() => {
    if (editingId) {
      const x = state.data.fills.find((f) => f.id === editingId);
      if (!x) { setEditingId(null); return; }
      wasEditing.current = true;
      setForm({
        carId: x.carId, station: x.station || '', fuel: x.fuel, litres: inputNum(x.litres), total: inputNum(x.total),
        km: x.km > 0 ? inputNum(x.km) : '', odo: x.odo != null ? String(x.odo) : '', date: x.date, full: !!x.full,
      });
      setLoc(x.lat != null && x.lng != null ? { lat: x.lat, lng: x.lng, acc: x.acc || 0 } : null);
      setKmAuto(false); setMsgs(null); setLocMsg(null); setConfirmDel(false); setResult(null);
      warnSig.current = null;
      void contentRef.current?.scrollToTop(0);
    } else if (wasEditing.current) {
      wasEditing.current = false;
      resetForm(defaultCarId(state.data, state.scope));
    }
  }, [editingId]);

  // v1: leaving Registrar clears the saved-result card.
  useIonViewWillLeave(() => setResult(null));

  const editingFill = editingId ? data.fills.find((f) => f.id === editingId) : undefined;
  // Cars to choose from: the active ones, plus the edited fill's own car if it is archived.
  const cars = activeCars(data).concat(data.cars.filter((c) => c.archived && c.id === editingFill?.carId));
  const car = cars.find((c) => c.id === form.carId) ?? cars.find((c) => c.id === defaultCarId(data, state.scope));
  const carId = car?.id ?? form.carId;
  const fuelOptions = FUELS.filter((f) => (car ? car.fuels.includes(f) : true) || (editingFill?.fuel === f && editingFill.carId === carId));
  const fuel = fuelOptions.includes(form.fuel) ? form.fuel : defaultFuel(data, car);
  const carFills = data.fills.filter((f) => f.carId === carId);

  const names = stationNames(data.fills);
  const chips = stationChips(data.fills);
  const curStation = norm(form.station);

  const litresN = parseNum(form.litres), totalN = parseNum(form.total);
  const ppl = litresN != null && litresN > 0 && totalN != null && totalN > 0 ? totalN / litresN : null;
  const hasOthers = carFills.some((f) => f.id !== editingId);
  const kmHint = hasOthers
    ? (kmAuto ? 'Calculado pelo odômetro.' : 'Pelo hodômetro parcial ou diferença do odômetro.')
    : 'Primeiro registro: o km pode ficar em branco, ele serve só de ponto de partida.';

  /** Any edit invalidates a pending "save again to confirm". */
  const set = (p: Partial<Form>) => { warnSig.current = null; setForm((f) => ({ ...f, ...p })); };

  const autoKm = (odoText: string, forCar: string, kmText: string, auto: boolean) => {
    const km = kmFromOdo(parseNum(odoText), lastOdo(data.fills.filter((f) => f.carId === forCar), editingId ?? undefined));
    if (km != null && (!kmText || auto)) { setKmAuto(true); return inputNum(km); }
    return kmText;
  };

  const onOdo = (v: string) => set({ odo: v, km: autoKm(v, carId, form.km, kmAuto) });
  const onKm = (v: string) => { setKmAuto(false); set({ km: v }); };

  const pickCar = (c: Car) => {
    if (c.id === carId) return;
    const nextFuel = c.fuels.includes(fuel) && editingId ? fuel : defaultFuel(data, c);
    const r = kmAfterCarChange(kmAuto, form.km, parseNum(form.odo), lastOdo(data.fills.filter((f) => f.carId === c.id), editingId ?? undefined), inputNum);
    if (r.kmAuto !== kmAuto) setKmAuto(r.kmAuto);
    set({ carId: c.id, fuel: nextFuel, km: r.km });
  };

  const locate = async () => {
    if (locating.current) return;
    locating.current = true;
    setLocMsg({ kind: '', body: 'Buscando sua localização…' });
    try {
      const r = await getPosition();
      if (!r.ok) { setLoc(null); setLocMsg({ kind: 'warn', body: geoMessage(r.reason) }); return; }
      const l = { lat: r.lat, lng: r.lng, acc: Math.round(r.acc) };
      setLoc(l);
      const near = nearestStation(state.data.fills, l.lat, l.lng, NEAR_STATION_M);
      if (near) {
        set({ station: near.name });
        setLocMsg({ kind: 'ok', body: <>Posto reconhecido: <b>{near.name}</b> (a {Math.round(near.d)} m). Confirme ou troque o nome.</> });
      } else {
        setLocMsg({ kind: 'ok', body: 'Local registrado (precisão de ~' + l.acc + ' m). Dê um nome ao posto: nas próximas vezes eu reconheço sozinho.' });
      }
    } finally {
      locating.current = false;
    }
  };

  const save = async () => {
    if (saving.current) return;
    const draft: DraftFields = {
      id: editingId ?? '__draft__', carId, station: form.station.trim(),
      litres: parseNum(form.litres), total: parseNum(form.total), km: parseNum(form.km),
    };
    const errs = validateDraft(draft, data.fills);
    if (errs.length) { setMsgs({ kind: 'bad', list: errs }); return; }
    const odo = parseNum(form.odo);
    const fill: Fill = {
      id: draft.id, carId, date: form.date || todayISO(), createdAt: editingFill?.createdAt ?? Date.now(),
      station: draft.station, fuel, litres: draft.litres as number, total: draft.total as number, km: draft.km ?? 0, full: form.full,
      ...(odo != null ? { odo } : {}),
      ...(loc ? { lat: loc.lat, lng: loc.lng, acc: loc.acc } : {}),
    };
    const chk = checkDraft(carFills, fill);
    const sig = JSON.stringify([carId, fill.station, fill.litres, fill.total, fill.km, fill.date, fill.fuel, fill.full]);
    if (chk.warnings.length && warnSig.current !== sig) {
      warnSig.current = sig;
      setMsgs({ kind: 'warn', list: chk.warnings, force: true });
      return;
    }

    saving.current = true;
    setBusy(true);
    try {
      const wasEdit = editingId != null;
      const id = editingId ?? uid();
      let late: string[] | null = null;
      let summary: ResultSummary | null = null;
      const ok = await update((x) => {
        // Re-derive from the latest data: another save may have landed meanwhile.
        late = null;
        const old = wasEdit ? x.fills.find((f) => f.id === id) : undefined;
        if (wasEdit && !old) { late = ['Esse abastecimento não existe mais.']; return x; }
        if (!x.cars.some((c) => c.id === carId)) { late = ['Esse carro não existe mais. Escolha outro.']; return x; }
        const e = validateDraft({ ...draft, id }, x.fills);
        if (e.length) { late = e; return x; }
        const next = upsertFill(x, { ...fill, id, createdAt: old?.createdAt ?? fill.createdAt });
        summary = resultSummary(next.fills, id, wasEdit);
        return { ...next, lastFuel: { ...x.lastFuel, [carId]: fuel } };
      });
      if (!ok) { setMsgs({ kind: 'bad', list: [SAVE_FAIL] }); return; }
      if (late) { setMsgs({ kind: 'bad', list: late }); return; }
      setResult(summary);
      if (wasEdit) setEditingId(null);
      else resetForm(carId, fuel);
      void contentRef.current?.scrollToTop(300);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const remove = async () => {
    if (saving.current || !editingId) return;
    const id = editingId;
    saving.current = true;
    setBusy(true);
    try {
      if (!(await update((x) => deleteFill(x, id)))) { setMsgs({ kind: 'bad', list: [SAVE_FAIL] }); return; }
      setResult({ title: 'Abastecimento excluído', kind: 'deleted' });
      setEditingId(null);
      void contentRef.current?.scrollToTop(300);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  return (
    <Page title="Registrar" contentRef={contentRef}>
      <LoadNotices />
      {editingFill && (
        <section className="app-card edit">
          <b>Editando o abastecimento de {dmy(editingFill.date)}</b>
          <p className="app-hint">Mude o que precisar e salve. Os cálculos são refeitos na hora.</p>
        </section>
      )}

      <section className="app-card">
        <span className="field-label" style={{ marginTop: 0 }}>Carro</span>
        <div className="chips" role="group" aria-label="Carro" style={{ marginTop: 0 }}>
          {cars.map((c) => (
            <button key={c.id} type="button" className="chip" aria-pressed={c.id === carId} onClick={() => pickCar(c)}>
              <span aria-hidden="true">{c.icon}</span> {c.name}
            </button>
          ))}
        </div>

        <label className="field-label" htmlFor="fStation">Posto</label>
        <input id="fStation" className="app-input" type="text" list="stList" placeholder="Nome do posto" autoComplete="off"
          autoCapitalize="words" enterKeyHint="next" value={form.station} onChange={(e) => set({ station: e.target.value })} />
        <datalist id="stList">{names.map((n) => <option key={n} value={n} />)}</datalist>
        {chips.length > 0 && (
          <div className="chips">
            {chips.map((n) => (
              <button key={n} type="button" className="chip" aria-pressed={norm(n) === curStation} onClick={() => set({ station: n })}>{n}</button>
            ))}
          </div>
        )}
        <div className="app-row" style={{ marginTop: 10 }}>
          <IonButton fill="outline" size="small" onClick={() => void locate()}>📍 Usar minha localização</IonButton>
          <a href={MAPS_URL} style={{ fontSize: 13, marginLeft: 'auto', color: 'var(--ion-color-primary)' }}
            onClick={(e) => { e.preventDefault(); void openExternal(MAPS_URL); }}>Ver postos no Maps</a>
        </div>
        {locMsg && <div className={'app-msg ' + locMsg.kind} style={{ marginTop: 10, marginBottom: 0 }}>{locMsg.body}</div>}

        <span className="field-label">Combustível</span>
        <div className="seg" role="group" aria-label="Combustível">
          {fuelOptions.map((f) => (
            <button key={f} type="button" aria-pressed={fuel === f} onClick={() => set({ fuel: f })}>
              <span className="dot" style={{ background: FUEL_COLOR[f] }} />{f}
            </button>
          ))}
        </div>

        <div className="app-grid2">
          <div>
            <label className="field-label" htmlFor="fLitres">Litros (da bomba)</label>
            <input id="fLitres" className="app-input" type="text" inputMode="decimal" placeholder="0,00" autoComplete="off"
              value={form.litres} onChange={(e) => set({ litres: e.target.value })} />
          </div>
          <div>
            <label className="field-label" htmlFor="fTotal">Valor pago (R$)</label>
            <input id="fTotal" className="app-input" type="text" inputMode="decimal" placeholder="0,00" autoComplete="off"
              value={form.total} onChange={(e) => set({ total: e.target.value })} />
          </div>
        </div>
        <p className="app-hint">{ppl != null ? <>Preço: <b>{brl(ppl)}</b> por litro</> : '\u00a0'}</p>

        <label className="field-label" htmlFor="fKm">Km rodados desde o último abastecimento</label>
        <input id="fKm" className="app-input" type="text" inputMode="decimal" placeholder="0" autoComplete="off"
          value={form.km} onChange={(e) => onKm(e.target.value)} />
        <p className="app-hint">{kmHint}</p>
        <details>
          <summary>Prefere informar o odômetro?</summary>
          <label className="field-label" htmlFor="fOdo">Odômetro atual (km)</label>
          <input id="fOdo" className="app-input" type="text" inputMode="numeric" placeholder="Ex.: 84350" autoComplete="off"
            value={form.odo} onChange={(e) => onOdo(e.target.value)} />
          <p className="app-hint">Se houver um odômetro anterior registrado, calculo os km rodados sozinho.</p>
        </details>

        <label className="field-label" htmlFor="fDate">Data</label>
        <input id="fDate" className="app-input" type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />

        <div className="switch">
          <div><b>Encheu o tanque até desarmar?</b><small>Só tanque cheio entra no cálculo do veredito</small></div>
          <IonToggle aria-label="Tanque cheio" checked={form.full} onIonChange={(e) => set({ full: e.detail.checked })} />
        </div>

        {msgs && (
          <div style={{ marginTop: 12 }}>
            {msgs.list.map((m) => <div key={m} className={'app-msg ' + msgs.kind}>{m}</div>)}
            {msgs.force && <p className="app-hint">Toque em salvar de novo se estiver tudo certo.</p>}
          </div>
        )}

        <div style={{ marginTop: 16 }}>
          <IonButton expand="block" disabled={busy} onClick={() => void save()}>
            {editingId ? 'Salvar alterações' : 'Salvar abastecimento'}
          </IonButton>
          {editingId && (
            <div className="app-grid2" style={{ marginTop: 10 }}>
              <IonButton fill="outline" disabled={busy} onClick={() => setEditingId(null)}>Cancelar</IonButton>
              {confirmDel
                ? <IonButton color="danger" disabled={busy} onClick={() => void remove()}>Confirmar exclusão</IonButton>
                : <IonButton fill="outline" color="danger" disabled={busy} onClick={() => setConfirmDel(true)}>Excluir</IonButton>}
            </div>
          )}
        </div>
      </section>

      {result && <div ref={resultRef}><ResultCard r={result} /></div>}
    </Page>
  );
}

function ResultCard({ r }: { r: NonNullable<Result> }) {
  return (
    <section className="app-card" role="status">
      <h2>{r.title}</h2>
      {r.kind === 'baseline' && (
        <p style={{ margin: 0 }}>Primeiro tanque cheio: ponto de partida. No próximo abastecimento com tanque cheio eu calculo o km/L.</p>
      )}
      {r.kind === 'pending' && (
        <p style={{ margin: 0 }}>Abastecimento parcial. Ele soma no ciclo e fecha quando você encher o tanque de novo.</p>
      )}
      {r.kind === 'nokm' && (
        <p style={{ margin: 0 }}>Faltam km em algum abastecimento deste ciclo, então não consegui calcular o km/L.</p>
      )}
      {r.kind === 'cycle' && (
        <>
          <div className="kpis">
            <div className="kpi"><small>Km/L deste tanque</small><b>{nf(r.kmL, 1)}</b><span>{nf(r.km, 0)} km · {nf(r.litres, 1)} L</span></div>
            <div className="kpi"><small>Custo por km</small><b>{brl(r.rkm)}</b><span>{brl(r.pricePerL)} por litro</span></div>
          </div>
          {!r.pure && <div className="app-msg" style={{ marginBottom: 0 }}>Houve troca de combustível neste ciclo, então ele não entra nas médias.</div>}
          {r.compare && (
            <div className={'app-msg ' + r.compare.tone} style={{ marginBottom: 0 }}>
              {r.fuel}: {pctS(r.compare.diff)} em relação à sua média anterior ({nf(r.compare.refKmL, 1)} km/L). Um tanque sozinho varia bastante; o veredito do posto vem de vários.
            </div>
          )}
        </>
      )}
    </section>
  );
}
