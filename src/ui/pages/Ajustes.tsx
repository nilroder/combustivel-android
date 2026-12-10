import { useRef, useState, type ChangeEvent } from 'react';
import {
  IonAlert, IonButton, IonButtons, IonCheckbox, IonContent, IonHeader, IonInput, IonModal, IonTitle, IonToolbar,
} from '@ionic/react';
import type { AppData, Car, Fuel } from '../../domain/types';
import { archiveCar, canRemoveCar, deleteCar, upsertCar } from '../../domain/appdata';
import { csvFileName, fillKey, parseCSV, toCSV } from '../../domain/csv';
import { FUELS, norm, parseNum, uid } from '../../domain/fuels';
import { shareCSV } from '../../platform/platform';
import { SAVE_FAIL, useApp } from '../../state/AppContext';
import { Page } from '../components/Page';

const ICONS = ['🚗', '🚙', '🛻', '🏎️', '🚐', '🏍️'];
const COLORS = [
  { c: '#0f766e', n: 'Verde-azulado' },
  { c: '#2563eb', n: 'Azul' },
  { c: '#d9801a', n: 'Laranja' },
  { c: '#b42318', n: 'Vermelho' },
  { c: '#7656d1', n: 'Roxo' },
  { c: '#4b5852', n: 'Cinza' },
];
const todayISO = () => new Date().toLocaleDateString('sv-SE');
const plural = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);
const numText = (n: number) => String(n).replace('.', ',');

export default function Ajustes() {
  return (
    <Page title="Ajustes">
      <Carros />
      <Backup />
      <Criterios />
    </Page>
  );
}

/* ---------- Carros ---------- */

interface Draft { id: string | null; name: string; icon: string; color: string; fuels: Fuel[]; tank: string }

const newDraft = (): Draft => ({ id: null, name: '', icon: ICONS[0], color: COLORS[0].c, fuels: [...FUELS], tank: '' });
const draftOf = (c: Car): Draft => ({
  id: c.id, name: c.name, icon: c.icon, color: c.color, fuels: [...c.fuels], tank: c.tankL != null ? numText(c.tankL) : '',
});

function draftError(d: Draft, data: AppData): string | null {
  const name = d.name.trim();
  if (!name) return 'Dê um nome ao carro.';
  if (data.cars.some((c) => c.id !== d.id && norm(c.name) === norm(name))) return 'Já existe um carro com esse nome.';
  if (!d.fuels.length) return 'Escolha pelo menos um combustível.';
  if (d.tank.trim()) {
    const t = parseNum(d.tank);
    if (t == null || !(t > 0)) return 'Tanque inválido. Deixe em branco se não souber.';
  }
  return null;
}

function Carros() {
  const { state, update } = useApp();
  const data = state.data;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toDelete, setToDelete] = useState<Car | null>(null);
  const cars = [...data.cars].sort((a, b) => Number(a.archived) - Number(b.archived));
  const count = (id: string) => data.fills.filter((f) => f.carId === id).length;

  const toggleArchive = (c: Car) => {
    if (!c.archived && !canRemoveCar(data, c.id)) return;
    void update((d) => archiveCar(d, c.id, !c.archived));
  };
  const remove = (c: Car) => {
    if (!canRemoveCar(data, c.id)) return;
    void update((d) => deleteCar(d, c.id));
  };

  return (
    <section className="app-card">
      <h2>Carros</h2>
      {cars.map((c) => {
        const last = !c.archived && !canRemoveCar(data, c.id);
        const n = count(c.id);
        return (
          <div key={c.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--app-line)', opacity: c.archived ? 0.7 : 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span aria-hidden="true" style={{
                width: 44, height: 44, borderRadius: '50%', flex: 'none', display: 'inline-flex', alignItems: 'center',
                justifyContent: 'center', fontSize: 24, background: c.color + '26', border: '2px solid ' + c.color,
              }}>{c.icon}</span>
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 17 }}>{c.name}</b>{c.archived && <span className="app-sub"> · Arquivado</span>}
                <div className="app-sub" style={{ marginTop: 2 }}>
                  {c.fuels.join(' · ')}{c.tankL != null ? ' · tanque ' + numText(c.tankL) + ' L' : ''} · {plural(n, 'abastecimento', 'abastecimentos')}
                </div>
              </div>
            </div>
            <div className="app-row" style={{ marginTop: 8 }}>
              <IonButton fill="outline" size="small" onClick={() => setDraft(draftOf(c))}>Editar</IonButton>
              <IonButton fill="outline" size="small" disabled={last} onClick={() => toggleArchive(c)}>
                {c.archived ? 'Desarquivar' : 'Arquivar'}
              </IonButton>
              <IonButton fill="outline" size="small" color="danger" disabled={last} onClick={() => setToDelete(c)}>Excluir</IonButton>
            </div>
            {last && (
              <p className="app-hint">É o único carro ativo, por isso não dá para arquivar nem excluir.</p>
            )}
          </div>
        );
      })}
      <IonButton expand="block" style={{ marginTop: 12 }} onClick={() => setDraft(newDraft())}>Adicionar carro</IonButton>

      <CarModal draft={draft} onClose={() => setDraft(null)} />

      <IonAlert
        isOpen={toDelete != null}
        header="Excluir carro"
        message={toDelete
          ? 'Excluir ' + toDelete.name + ' e ' + plural(count(toDelete.id), 'abastecimento', 'abastecimentos') + '? Isso não pode ser desfeito.'
          : ''}
        buttons={[
          { text: 'Cancelar', role: 'cancel' },
          ...(toDelete && !toDelete.archived ? [{ text: 'Arquivar', handler: () => { toggleArchive(toDelete); } }] : []),
          { text: 'Excluir', role: 'destructive', handler: () => { if (toDelete) remove(toDelete); } },
        ]}
        onDidDismiss={() => setToDelete(null)}
      />
    </section>
  );
}

function CarModal({ draft, onClose }: { draft: Draft | null; onClose(): void }) {
  const { state, update } = useApp();
  const [d, setD] = useState<Draft>(newDraft());
  const [err, setErr] = useState<string | null>(null);
  const set = (p: Partial<Draft>) => { setD((x) => ({ ...x, ...p })); setErr(null); };

  const saving = useRef(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (saving.current) return;
    const e = draftError(d, state.data);
    if (e) { setErr(e); return; }
    saving.current = true;
    setBusy(true);
    try {
      const id = d.id ?? uid();
      let late: string | null = null;
      const ok = await update((x) => {
        // Re-check against the latest data: another save may have landed meanwhile.
        late = draftError(d, x);
        if (late) return x;
        const old = d.id ? x.cars.find((c) => c.id === d.id) : undefined;
        return upsertCar(x, {
          id, name: d.name.trim(), icon: d.icon, color: d.color,
          fuels: FUELS.filter((f) => d.fuels.includes(f)),
          tankL: d.tank.trim() ? parseNum(d.tank) : null,
          archived: old?.archived ?? false,
        });
      });
      if (!ok) setErr(SAVE_FAIL);
      else if (late) setErr(late);
      else onClose();
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  return (
    <IonModal isOpen={draft != null} onWillPresent={() => { setD(draft ?? newDraft()); setErr(null); }} onDidDismiss={onClose}>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start"><IonButton onClick={onClose}>Cancelar</IonButton></IonButtons>
          <IonTitle>{d.id ? 'Editar carro' : 'Novo carro'}</IonTitle>
          <IonButtons slot="end"><IonButton strong disabled={busy} onClick={() => void save()}>Salvar</IonButton></IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <IonInput label="Nome" labelPlacement="stacked" fill="outline" placeholder="Ex.: Hatch prata" maxlength={40}
          value={d.name} onIonInput={(e) => set({ name: String(e.detail.value ?? '') })} />

        <span className="field-label">Ícone</span>
        <div className="pick-row" role="group" aria-label="Ícone">
          {ICONS.map((i) => (
            <button key={i} type="button" className="pick" aria-pressed={d.icon === i} onClick={() => set({ icon: i })}>{i}</button>
          ))}
        </div>

        <span className="field-label">Cor</span>
        <div className="pick-row" role="group" aria-label="Cor">
          {COLORS.map((c) => (
            <button key={c.c} type="button" className="pick swatch" aria-label={c.n} aria-pressed={d.color === c.c}
              style={{ background: c.c }} onClick={() => set({ color: c.c })} />
          ))}
        </div>

        <span className="field-label">Combustíveis que o carro aceita</span>
        {FUELS.map((f) => (
          <div key={f} style={{ minHeight: 48, display: 'flex', alignItems: 'center' }}>
            <IonCheckbox labelPlacement="end" justify="start" checked={d.fuels.includes(f)}
              onIonChange={(e) => set({ fuels: e.detail.checked ? [...d.fuels, f] : d.fuels.filter((x) => x !== f) })}>
              {f}
            </IonCheckbox>
          </div>
        ))}

        <div style={{ marginTop: 16 }}>
          <IonInput label="Tanque (litros, opcional)" labelPlacement="stacked" fill="outline" inputmode="decimal"
            placeholder="Ex.: 45" value={d.tank} onIonInput={(e) => set({ tank: String(e.detail.value ?? '') })} />
        </div>
        <p className="app-hint">Com o tanque cadastrado, o app mostra quanto você economiza num tanque cheio.</p>

        {err && <div className="app-msg bad" style={{ marginTop: 12 }}>{err}</div>}
        <IonButton expand="block" style={{ marginTop: 16 }} disabled={busy} onClick={() => void save()}>Salvar</IonButton>
      </IonContent>
    </IonModal>
  );
}

/* ---------- Backup ---------- */

function Backup() {
  const { state, update } = useApp();
  const [mode, setMode] = useState<'none' | 'export' | 'import'>('none');
  const [csv, setCsv] = useState('');
  const [expMsg, setExpMsg] = useState('');
  const [impText, setImpText] = useState('');
  const [impMsg, setImpMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const importing = useRef(false);
  const exportRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const doExport = async () => {
    const text = toCSV(state.data);
    setCsv(text);
    setMode('export');
    setExpMsg('');
    const r = await shareCSV(csvFileName(todayISO()), text);
    if (r.ok) setExpMsg('Backup pronto.');
    else if (r.reason !== 'cancel') setExpMsg('Não consegui gerar o arquivo. Use Copiar.');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(csv);
      setExpMsg('Copiado.');
    } catch {
      exportRef.current?.select();
      setExpMsg('Selecione e copie o texto manualmente.');
    }
  };

  const runImport = async (text: string) => {
    if (importing.current) return;
    if (!text.trim()) { setImpMsg('Cole o texto do CSV ou escolha um arquivo .csv.'); return; }
    importing.current = true;
    setBusy(true);
    try {
      let res = { added: 0, dup: 0, bad: 0, cars: 0 };
      const ok = await update((d) => {
        const r = parseCSV(text, d, d.activeCarId, uid, Date.now());
        let next = d;
        for (const c of r.newCars) next = upsertCar(next, c);
        const seen = new Set(next.fills.map(fillKey));
        const fills = next.fills.slice();
        let added = 0;
        let dup = r.dup;
        for (const rec of r.records) {
          const k = fillKey(rec);
          if (seen.has(k)) { dup++; continue; }
          seen.add(k);
          fills.push(rec);
          added++;
        }
        res = { added, dup, bad: r.bad, cars: r.newCars.length };
        return { ...next, fills };
      });
      if (!ok) { setImpMsg(SAVE_FAIL); return; }
      const parts: string[] = [];
      if (res.added) parts.push(res.added + ' importado' + (res.added === 1 ? '' : 's'));
      if (res.dup) parts.push(res.dup + ' repetido' + (res.dup === 1 ? '' : 's') + ' pulado' + (res.dup === 1 ? '' : 's'));
      if (res.bad) parts.push(res.bad + ' linha(s) ignorada(s)');
      if (res.cars) parts.push(res.cars + ' carro(s) criado(s)');
      setImpMsg((parts.length ? parts.join(', ') : '0 importados') + '.');
      if (res.added) setImpText('');
    } finally {
      importing.current = false;
      setBusy(false);
    }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    let txt: string;
    try { txt = await f.text(); } catch { setImpMsg('Não consegui ler o arquivo.'); return; }
    setImpText(txt);
    await runImport(txt);
  };

  return (
    <section className="app-card">
      <h2>Backup</h2>
      <p className="app-hint" style={{ marginTop: 0 }}>Todos os carros vão num arquivo só, com o nome do carro em cada linha.</p>
      <div className="app-row" style={{ marginTop: 8 }}>
        <IonButton onClick={() => void doExport()}>Exportar (CSV)</IonButton>
        <IonButton fill="outline" onClick={() => { setMode(mode === 'import' ? 'none' : 'import'); setImpMsg(''); }}>Importar</IonButton>
      </div>

      {mode === 'export' && (
        <>
          <p className="app-hint">Se preferir, copie o texto abaixo e guarde onde quiser.</p>
          <textarea ref={exportRef} className="app-text" readOnly value={csv} aria-label="Texto do backup" />
          <div className="app-row" style={{ marginTop: 8 }}>
            <IonButton fill="outline" onClick={() => void copy()}>Copiar</IonButton>
            <span className="app-hint" role="status" style={{ margin: 0 }}>{expMsg}</span>
          </div>
        </>
      )}

      {mode === 'import' && (
        <>
          <p className="app-hint">
            Cole linhas no formato do CSV exportado (data,posto,combustível,litros,valor,km,tanque cheio,lat,lng,carro). Linhas sem carro vão para o carro ativo. Um carro que não existe é criado.
          </p>
          <textarea className="app-text" value={impText} onChange={(e) => setImpText(e.target.value)}
            placeholder="2026-11-12,Posto X,Álcool,42.5,198.90,410,sim" aria-label="Texto para importar" />
          <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" style={{ display: 'none' }} onChange={(e) => void onFile(e)} />
          <div className="app-row" style={{ marginTop: 8 }}>
            <IonButton fill="outline" disabled={busy} onClick={() => fileRef.current?.click()}>Escolher arquivo .csv</IonButton>
            <IonButton disabled={busy} onClick={() => void runImport(impText)}>Importar</IonButton>
          </div>
          {impMsg && <p className="app-hint" role="status">{impMsg}</p>}
        </>
      )}
    </section>
  );
}

/* ---------- Critérios de posto suspeito ---------- */

function Criterios() {
  const { state, update } = useApp();
  const s = state.data.settings;
  const [min, setMin] = useState(String(s.minCycles));
  const [warn, setWarn] = useState(numText(s.warn));
  const [sus, setSus] = useState(numText(s.suspect));
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);

  const apply = async () => {
    const m = parseNum(min), w = parseNum(warn), su = parseNum(sus);
    if (!(m != null && m >= 1 && w != null && w > 0 && su != null && su >= w)) {
      setMsg({ kind: 'bad', text: 'Confira os valores: tanques mínimos a partir de 1, atenção maior que 0 e suspeito pelo menos igual a atenção.' });
      return;
    }
    const settings = { minCycles: Math.round(m), warn: w, suspect: su };
    if (await update((d) => ({ ...d, settings }))) {
      setMin(String(settings.minCycles));
      setMsg({ kind: 'ok', text: 'Critérios aplicados.' });
    } else setMsg({ kind: 'bad', text: SAVE_FAIL });
  };

  return (
    <section className="app-card">
      <h2>Critérios de posto suspeito</h2>
      <p className="app-hint" style={{ marginTop: 0 }}>
        Um posto fica em Atenção quando o km/L dele está {numText(s.warn)}% abaixo dos outros postos, e Suspeito quando está {numText(s.suspect)}% abaixo. Só opino com {s.minCycles} tanques cheios ou mais.
      </p>
      <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
        <IonInput label="Tanques mínimos" labelPlacement="stacked" fill="outline" inputmode="numeric"
          value={min} onIonInput={(e) => { setMin(String(e.detail.value ?? '')); setMsg(null); }} />
        <IonInput label="Atenção (%)" labelPlacement="stacked" fill="outline" inputmode="decimal"
          value={warn} onIonInput={(e) => { setWarn(String(e.detail.value ?? '')); setMsg(null); }} />
        <IonInput label="Suspeito (%)" labelPlacement="stacked" fill="outline" inputmode="decimal"
          value={sus} onIonInput={(e) => { setSus(String(e.detail.value ?? '')); setMsg(null); }} />
      </div>
      <IonButton expand="block" fill="outline" style={{ marginTop: 12 }} onClick={() => void apply()}>Aplicar</IonButton>
      {msg && <div className={'app-msg ' + msg.kind} style={{ marginTop: 12, marginBottom: 0 }}>{msg.text}</div>}
    </section>
  );
}
