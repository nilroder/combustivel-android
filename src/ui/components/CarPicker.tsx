import { activeCars } from '../../domain/appdata';
import { useApp } from '../../state/AppContext';

/** Horizontal chip row of the non-archived cars, plus "Todos" when allowAll. */
export function CarPicker({ allowAll = false }: { allowAll?: boolean }) {
  const { state, setScope } = useApp();
  const cars = activeCars(state.data);
  const current = state.scope === 'all' && !allowAll ? state.data.activeCarId : state.scope;
  return (
    <div className="car-picker" role="group" aria-label="Carro">
      {cars.map((c) => (
        <button key={c.id} type="button" className="car-chip" aria-pressed={current === c.id} onClick={() => setScope(c.id)}>
          <span aria-hidden="true">{c.icon}</span>
          {c.name}
        </button>
      ))}
      {allowAll && (
        <button type="button" className="car-chip" aria-pressed={current === 'all'} onClick={() => setScope('all')}>
          Todos
        </button>
      )}
    </div>
  );
}
