import type { ReactNode, Ref } from 'react';
import { IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonPage, IonSpinner, IonTitle, IonToolbar } from '@ionic/react';
import { useApp } from '../../state/AppContext';
import { CarPicker } from './CarPicker';

/** The real shell of every tab: header (with optional car picker and back button) and content that waits for the data. */
export function Page({ title, picker = false, back, contentRef, children }: {
  title: string; picker?: boolean; back?: string; contentRef?: Ref<HTMLIonContentElement>; children?: ReactNode;
}) {
  const { state, retryLoad } = useApp();
  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          {back && (
            <IonButtons slot="start">
              <IonBackButton defaultHref={back} text="" aria-label="Voltar" />
            </IonButtons>
          )}
          <IonTitle>{title}</IonTitle>
        </IonToolbar>
        {picker && state.status === 'ready' && (
          <IonToolbar>
            <CarPicker allowAll />
          </IonToolbar>
        )}
      </IonHeader>
      <IonContent className="ion-padding" ref={contentRef}>
        {state.status === 'loading' && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 32 }}>
            <IonSpinner name="crescent" aria-label="Carregando" />
          </div>
        )}
        {state.status === 'error' && (
          <div className="app-msg bad">
            Não consegui ler os dados salvos no celular. Nada será sobrescrito.
            <div style={{ marginTop: 8 }}>
              <IonButton size="small" fill="outline" color="danger" onClick={retryLoad}>Tentar de novo</IonButton>
            </div>
          </div>
        )}
        {state.status === 'ready' && children}
      </IonContent>
    </IonPage>
  );
}

/** Messages from loading the saved data (migration from v1, damaged data). Shown on Registrar. */
export function LoadNotices() {
  const { state } = useApp();
  if (state.status !== 'ready' || !state.notice) return null;
  if (state.notice === 'migrated') {
    return (
      <section className="app-card">
        <p style={{ margin: 0 }}>Seus abastecimentos foram para o carro “Meu carro”. Dê um nome a ele em Ajustes.</p>
        <IonButton fill="outline" style={{ marginTop: 10 }} routerLink="/ajustes">Ir para Ajustes</IonButton>
      </section>
    );
  }
  return (
    <div className="app-msg warn">
      Os dados salvos estavam danificados. Guardei uma cópia e comecei do zero. Se você tem um backup em CSV, importe em Ajustes.
      <div style={{ marginTop: 8 }}>
        <IonButton size="small" fill="outline" routerLink="/ajustes">Ir para Ajustes</IonButton>
      </div>
    </div>
  );
}
