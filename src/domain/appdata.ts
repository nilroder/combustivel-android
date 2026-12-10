import type { AppData, Car, Cycle, Fill, Scope } from './types';
import { FUELS, uid } from './fuels';
import { DEFAULTS } from './stations';
import { analyze } from './cycles';

export function emptyData(): AppData {
  const id = uid();
  return {
    schema: 2,
    cars: [{ id, name: 'Meu carro', icon: '🚗', color: '#0f766e', fuels: [...FUELS], tankL: null, archived: false }],
    fills: [],
    activeCarId: id,
    settings: { ...DEFAULTS },
    lastFuel: {},
    dismissedAlert: {},
  };
}

export function upsertFill(d: AppData, fill: Fill): AppData {
  const i = d.fills.findIndex((f) => f.id === fill.id);
  const fills = d.fills.slice();
  if (i >= 0) fills[i] = fill;
  else fills.push(fill);
  return { ...d, fills };
}

export function deleteFill(d: AppData, id: string): AppData {
  return { ...d, fills: d.fills.filter((f) => f.id !== id) };
}

export function upsertCar(d: AppData, car: Car): AppData {
  const i = d.cars.findIndex((c) => c.id === car.id);
  const cars = d.cars.slice();
  if (i >= 0) cars[i] = car;
  else cars.push(car);
  return { ...d, cars };
}

export function activeCars(d: AppData): Car[] {
  return d.cars.filter((c) => !c.archived);
}

/** A car can be removed/archived only if another non-archived car remains. */
export function canRemoveCar(d: AppData, carId: string): boolean {
  return d.cars.some((c) => c.id !== carId && !c.archived);
}

function nextActive(d: AppData, carId: string): string {
  if (d.activeCarId !== carId) return d.activeCarId;
  return d.cars.find((c) => c.id !== carId && !c.archived)!.id;
}

export function deleteCar(d: AppData, carId: string): AppData {
  if (!canRemoveCar(d, carId)) throw new Error('last-car');
  const lastFuel = { ...d.lastFuel };
  const dismissedAlert = { ...d.dismissedAlert };
  delete lastFuel[carId];
  delete dismissedAlert[carId];
  return {
    ...d,
    activeCarId: nextActive(d, carId),
    cars: d.cars.filter((c) => c.id !== carId),
    fills: d.fills.filter((f) => f.carId !== carId),
    lastFuel,
    dismissedAlert,
  };
}

export function archiveCar(d: AppData, carId: string, archived: boolean): AppData {
  if (archived && !canRemoveCar(d, carId)) throw new Error('last-car');
  const cars = d.cars.map((c) => (c.id === carId ? { ...c, archived } : c));
  return { ...d, cars, activeCarId: archived ? nextActive(d, carId) : d.activeCarId };
}

export function setActive(d: AppData, carId: string): AppData {
  const c = d.cars.find((x) => x.id === carId);
  if (!c || c.archived) return d;
  return { ...d, activeCarId: carId };
}

export function scopeFills(d: AppData, scope: Scope): Fill[] {
  return scope === 'all' ? d.fills : d.fills.filter((f) => f.carId === scope);
}

export function scopeCycles(d: AppData, scope: Scope): Cycle[] {
  if (scope !== 'all') return analyze(scopeFills(d, scope)).cycles;
  return d.cars.flatMap((c) => analyze(d.fills.filter((f) => f.carId === c.id)).cycles);
}
