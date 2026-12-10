import { useEffect, useRef } from 'react';
import { IonApp, IonIcon, IonLabel, IonRouterOutlet, IonTabBar, IonTabButton, IonTabs, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { barChartOutline, createOutline, listOutline, settingsOutline, speedometerOutline } from 'ionicons/icons';
import { Redirect, Route, useHistory, useLocation } from 'react-router-dom';

import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import '@ionic/react/css/padding.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';
import './theme.css';

import { AppProvider, useApp } from './state/AppContext';
import { backAction } from './state/back';
import { applyStatusBar, exitApp, onBack } from './platform/platform';
import { LoadNotices, Page } from './ui/components/Page';
import Ajustes from './ui/pages/Ajustes';

// Android back is handled only by BackButton below (Ionic's own handler would close overlays twice).
setupIonicReact({ mode: 'md', hardwareBackButton: false });

const tabs = [
  { path: '/registrar', label: 'Registrar', icon: createOutline },
  { path: '/painel', label: 'Painel', icon: speedometerOutline },
  { path: '/relatorios', label: 'Relatórios', icon: barChartOutline },
  { path: '/historico', label: 'Histórico', icon: listOutline },
  { path: '/ajustes', label: 'Ajustes', icon: settingsOutline },
];
const tabId = (path: string) => path.slice(1);

// Placeholders until the real pages land; they already sit in the real shell.
const Registrar = () => <Page title="Registrar"><LoadNotices /></Page>;
const Painel = () => <Page title="Painel" picker />;
const Relatorios = () => <Page title="Relatórios" picker />;
const Historico = () => <Page title="Histórico" picker />;

const OVERLAYS = 'ion-modal, ion-alert, ion-action-sheet, ion-popover, ion-picker';

/** The top-most open Ionic overlay (closed inline overlays keep the overlay-hidden class). */
function topOverlay(): (HTMLElement & { dismiss(data?: unknown, role?: string): Promise<boolean> }) | null {
  const open = [...document.querySelectorAll<HTMLElement>(OVERLAYS)].filter((el) => !el.classList.contains('overlay-hidden'));
  return (open[open.length - 1] as never) ?? null;
}

let backRegistered = false;

function BackButton() {
  const history = useHistory();
  const location = useLocation();
  const { editingId, setEditingId } = useApp();
  const now = useRef({ tab: '', editing: false, history, setEditingId });
  now.current = { tab: location.pathname.split('/')[1] || 'registrar', editing: editingId != null, history, setEditingId };

  useEffect(() => {
    if (backRegistered) return;
    backRegistered = true;
    onBack(() => {
      const top = topOverlay();
      const s = now.current;
      switch (backAction({ modalOpen: top != null, editing: s.editing, tab: s.tab })) {
        case 'closeModal': void top!.dismiss(undefined, 'cancel'); break;
        case 'cancelEdit': s.setEditingId(null); break;
        case 'toReg': s.history.push('/registrar'); break;
        case 'exit': exitApp(); break;
      }
    });
  }, []);
  return null;
}

function useStatusBarTheme() {
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    void applyStatusBar(mq.matches);
    const on = (e: MediaQueryListEvent) => void applyStatusBar(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
}

const App = () => {
  useStatusBarTheme();
  return (
    <IonApp>
      <AppProvider>
        <IonReactRouter>
          <BackButton />
          <IonTabs>
            <IonRouterOutlet>
              <Route exact path="/registrar" component={Registrar} />
              <Route exact path="/painel" component={Painel} />
              <Route exact path="/relatorios" component={Relatorios} />
              <Route exact path="/historico" component={Historico} />
              <Route exact path="/ajustes" component={Ajustes} />
              <Route exact path="/" render={() => <Redirect to="/registrar" />} />
            </IonRouterOutlet>
            <IonTabBar slot="bottom">
              {tabs.map((t) => (
                <IonTabButton key={t.path} tab={tabId(t.path)} href={t.path}>
                  <IonIcon icon={t.icon} />
                  <IonLabel>{t.label}</IonLabel>
                </IonTabButton>
              ))}
            </IonTabBar>
          </IonTabs>
        </IonReactRouter>
      </AppProvider>
    </IonApp>
  );
};

export default App;
