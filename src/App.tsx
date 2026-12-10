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
import Ajustes from './ui/pages/Ajustes';
import Historico from './ui/pages/Historico';
import Painel from './ui/pages/Painel';
import Registrar from './ui/pages/Registrar';
import Relatorios from './ui/pages/Relatorios';
import Annual from './ui/pages/rel/Annual';
import CompareCars from './ui/pages/rel/CompareCars';
import FuelChoice from './ui/pages/rel/FuelChoice';
import PriceHistory from './ui/pages/rel/PriceHistory';
import Ranking from './ui/pages/rel/Ranking';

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
  const now = useRef({ tab: '', sub: false, editing: false, history, setEditingId });
  const parts = location.pathname.split('/');
  now.current = { tab: parts[1] || 'registrar', sub: !!parts[2], editing: editingId != null, history, setEditingId };

  useEffect(() => {
    if (backRegistered) return;
    backRegistered = true;
    onBack(() => {
      const top = topOverlay();
      const s = now.current;
      switch (backAction({ modalOpen: top != null, editing: s.editing, tab: s.tab })) {
        case 'closeModal': void top!.dismiss(undefined, 'cancel'); break;
        case 'cancelEdit': s.setEditingId(null); break;
        // A report page (/relatorios/<slug>) goes back to its list first.
        case 'toReg': s.history.push(s.sub ? '/' + s.tab : '/registrar'); break;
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
              <Route exact path="/relatorios/alcool-gasolina" component={FuelChoice} />
              <Route exact path="/relatorios/preco" component={PriceHistory} />
              <Route exact path="/relatorios/postos" component={Ranking} />
              <Route exact path="/relatorios/carros" component={CompareCars} />
              <Route exact path="/relatorios/resumo-anual" component={Annual} />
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
