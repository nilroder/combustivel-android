import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useIonToast } from '@ionic/react';
import type { AppData, LoadNotice, Scope } from '../domain/types';
import { emptyData, setActive } from '../domain/appdata';
import { createRepo } from '../data/repo';
import { prefsKV } from '../platform/platform';

export const SAVE_FAIL = 'Não consegui salvar no celular. Tente de novo.';

export type LoadStatus = 'loading' | 'ready' | 'error';

export interface AppState {
  status: LoadStatus;
  data: AppData;
  notice: LoadNotice;
  scope: Scope;
}

export interface AppApi {
  state: AppState;
  /** 'all' lives only in memory; a car id is also persisted as activeCarId. */
  setScope(s: Scope): void;
  /** Applies fn and saves; shows the save-failure toast when it returns false. */
  update(fn: (d: AppData) => AppData): Promise<boolean>;
  retryLoad(): void;
  editingId: string | null;
  setEditingId(id: string | null): void;
}

const Ctx = createContext<AppApi | null>(null);

export function useApp(): AppApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}

/** A car scope must point at a non-archived car; otherwise fall back to the active car. */
function validScope(d: AppData, s: Scope): Scope {
  if (s === 'all') return s;
  return d.cars.some((c) => c.id === s && !c.archived) ? s : d.activeCarId;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const repo = useMemo(() => createRepo(prefsKV), []);
  const [present] = useIonToast();
  const [state, setState] = useState<AppState>(() => ({
    status: 'loading', data: emptyData(), notice: null, scope: 'all',
  }));
  const [editingId, setEditingId] = useState<string | null>(null);
  const loading = useRef(false);

  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    setState((s) => ({ ...s, status: 'loading' }));
    try {
      const { data, notice } = await repo.load();
      setState({ status: 'ready', data, notice, scope: data.activeCarId });
    } catch {
      setState((s) => ({ ...s, status: 'error' }));
    } finally {
      loading.current = false;
    }
  }, [repo]);

  useEffect(() => { void load(); }, [load]);

  const update = useCallback(async (fn: (d: AppData) => AppData) => {
    const ok = await repo.update(fn);
    if (ok) {
      const data = repo.data();
      setState((s) => ({ ...s, data, scope: validScope(data, s.scope) }));
    } else {
      void present({ message: SAVE_FAIL, duration: 3500, position: 'bottom', color: 'danger' });
    }
    return ok;
  }, [repo, present]);

  const setScope = useCallback((s: Scope) => {
    setState((st) => ({ ...st, scope: validScope(st.data, s) }));
    if (s !== 'all' && state.status === 'ready' && s !== state.data.activeCarId) {
      void update((d) => setActive(d, s));
    }
  }, [update, state.status, state.data.activeCarId]);

  const retryLoad = useCallback(() => { void load(); }, [load]);

  const api = useMemo<AppApi>(() => ({
    state, setScope, update, retryLoad, editingId, setEditingId,
  }), [state, setScope, update, retryLoad, editingId]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
