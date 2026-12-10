import { IonApp, IonIcon, IonLabel, IonRouterOutlet, IonTabBar, IonTabButton, IonTabs, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { barChartOutline, createOutline, listOutline, settingsOutline, speedometerOutline } from 'ionicons/icons';
import { Redirect, Route } from 'react-router-dom';

import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import '@ionic/react/css/padding.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';
import './theme.css';

setupIonicReact({ mode: 'md' });

const tabs = [
  { path: '/registrar', label: 'Registrar', icon: createOutline },
  { path: '/painel', label: 'Painel', icon: speedometerOutline },
  { path: '/relatorios', label: 'Relatórios', icon: barChartOutline },
  { path: '/historico', label: 'Histórico', icon: listOutline },
  { path: '/ajustes', label: 'Ajustes', icon: settingsOutline },
];

const Placeholder = ({ title }: { title: string }) => <div style={{ padding: 16 }}>{title}</div>;

const App = () => (
  <IonApp>
    <IonReactRouter>
      <IonTabs>
        <IonRouterOutlet>
          {tabs.map((t) => (
            <Route key={t.path} exact path={t.path} render={() => <Placeholder title={t.label} />} />
          ))}
          <Route exact path="/" render={() => <Redirect to="/registrar" />} />
        </IonRouterOutlet>
        <IonTabBar slot="bottom">
          {tabs.map((t) => (
            <IonTabButton key={t.path} tab={t.label.toLowerCase()} href={t.path}>
              <IonIcon icon={t.icon} />
              <IonLabel>{t.label}</IonLabel>
            </IonTabButton>
          ))}
        </IonTabBar>
      </IonTabs>
    </IonReactRouter>
  </IonApp>
);

export default App;
