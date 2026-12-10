import { useHistory } from 'react-router-dom';
import { activeCars } from '../../domain/appdata';
import { useApp } from '../../state/AppContext';
import { Page } from '../components/Page';

interface Entry { slug: string; icon: string; title: string; desc: string; multiCar?: boolean }

export const REPORTS: Entry[] = [
  { slug: 'alcool-gasolina', icon: '⛽', title: 'Álcool ou gasolina?', desc: 'Digite os preços da bomba e veja qual compensa no seu carro.' },
  { slug: 'preco', icon: '📈', title: 'Evolução do preço do litro', desc: 'O preço que você pagou ao longo do tempo, por combustível.' },
  { slug: 'postos', icon: '🏪', title: 'Ranking de postos', desc: 'Onde o litro sai mais barato e onde o carro rende mais.' },
  { slug: 'carros', icon: '🚗', title: 'Comparar carros', desc: 'Custo por km e gasto total lado a lado.', multiCar: true },
  { slug: 'resumo-anual', icon: '🗓️', title: 'Resumo do ano', desc: 'Os totais do ano, para compartilhar como imagem.' },
];

export default function Relatorios() {
  const { state } = useApp();
  const history = useHistory();
  const many = activeCars(state.data).length >= 2;
  return (
    <Page title="Relatórios" picker>
      {REPORTS.filter((r) => !r.multiCar || many).map((r) => (
        <button key={r.slug} type="button" className="app-card rel-link" onClick={() => history.push('/relatorios/' + r.slug)}>
          <span className="ic" aria-hidden="true">{r.icon}</span>
          <span>
            <b>{r.title}</b>
            <small>{r.desc}</small>
          </span>
          <span className="go" aria-hidden="true">›</span>
        </button>
      ))}
    </Page>
  );
}
