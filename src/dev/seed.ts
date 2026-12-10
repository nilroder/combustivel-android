// DEV ONLY (loaded by main.tsx when import.meta.env.DEV and ?seed=demo). Synthetic data, no real places or dates.
import type { AppData, Car, Fill, Fuel, KV } from '../domain/types';
import { DEFAULTS } from '../domain/stations';

const STATIONS = ['Posto Alfa', 'Posto Beta', 'Posto Gama', 'Auto Posto Delta'];
const PRICE: Record<Fuel, number> = { 'Álcool': 3.9, 'Gasolina': 5.6, 'Gasolina Aditivada': 5.9 };

/** Small deterministic PRNG so the demo looks the same on every reload. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const iso = (d: Date) => d.toLocaleDateString('sv-SE');
const r2 = (n: number) => Math.round(n * 100) / 100;

function fillsFor(car: Car, kmL: Record<Fuel, number>, seed: number, now: Date): Fill[] {
  const rand = rng(seed);
  const out: Fill[] = [];
  const day = new Date(now);
  day.setMonth(day.getMonth() - 14);
  let odo = 20000 + Math.round(rand() * 30000);
  let i = 0;
  while (day < now && out.length < 30) {
    const fuel = car.fuels[Math.floor(rand() * car.fuels.length)];
    const litres = r2(30 + rand() * 14);
    const price = PRICE[fuel] * (1 + (out.length / 30) * 0.08 + (rand() - 0.5) * 0.04);
    const km = Math.round(litres * kmL[fuel] * (0.9 + rand() * 0.2));
    odo += km;
    out.push({
      id: car.id + '-' + i,
      carId: car.id,
      date: iso(day),
      createdAt: day.getTime(),
      station: STATIONS[Math.floor(rand() * STATIONS.length)],
      fuel,
      litres,
      total: r2(litres * price),
      km: i === 0 ? 0 : km,
      full: i === 0 || rand() > 0.12,
      odo,
    });
    i++;
    day.setDate(day.getDate() + 11 + Math.floor(rand() * 7));
  }
  return out;
}

export function demoData(now = new Date()): AppData {
  const hatch: Car = { id: 'demo-hatch', name: 'Hatch', icon: '🚗', color: '#0f766e', fuels: ['Álcool', 'Gasolina'], tankL: 44, archived: false };
  const suv: Car = { id: 'demo-suv', name: 'SUV', icon: '🚙', color: '#d9801a', fuels: ['Gasolina', 'Gasolina Aditivada'], tankL: 50, archived: false };
  return {
    schema: 2,
    cars: [hatch, suv],
    fills: [
      ...fillsFor(hatch, { 'Álcool': 8.6, 'Gasolina': 12.2, 'Gasolina Aditivada': 12.4 }, 7, now),
      ...fillsFor(suv, { 'Álcool': 6.8, 'Gasolina': 9.6, 'Gasolina Aditivada': 9.8 }, 11, now),
    ],
    activeCarId: hatch.id,
    settings: { ...DEFAULTS },
    lastFuel: {},
    dismissedAlert: {},
  };
}

/** Overwrites cc_data_v2 with the demo data. */
export async function seedDemo(kv: KV): Promise<void> {
  await kv.set('cc_data_v2', JSON.stringify(demoData()));
}
