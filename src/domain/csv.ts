import type { AppData, Car, Fill } from './types';
import { FUELS, byDate, norm, parseNum } from './fuels';

export const CSV_HEADER = 'data,posto,combustivel,litros,valor,km,tanque_cheio,lat,lng,carro';

const q = (s: unknown): string => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';

export function toCSV(d: AppData): string {
  const names = new Map(d.cars.map((c) => [c.id, c.name]));
  const rows = [...d.fills].sort(byDate).map((x) =>
    [
      x.date, q(x.station), q(x.fuel), x.litres, x.total, x.km || '', x.full ? 'sim' : 'nao',
      x.lat != null ? x.lat : '', x.lng != null ? x.lng : '', q(names.get(x.carId) ?? ''),
    ].join(','),
  );
  return CSV_HEADER + '\n' + rows.join('\n');
}

export function splitCSV(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQ) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false;
      } else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

export function fillKey(f: Fill): string {
  return [f.date, norm(f.station), f.fuel, f.litres, f.total].join('|') + '|' + f.carId;
}

export function parseCSV(
  text: string,
  d: AppData,
  activeCarId: string,
  makeId: () => string,
  now: number,
): { records: Fill[]; newCars: Car[]; bad: number; dup: number } {
  const lines = String(text).replace(/^﻿/, '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const seen = new Set(d.fills.map(fillKey));
  const carsByName = new Map<string, string>();
  for (const c of d.cars) if (!carsByName.has(norm(c.name))) carsByName.set(norm(c.name), c.id);
  const records: Fill[] = [];
  const newCars: Car[] = [];
  let bad = 0;
  let dup = 0;
  for (const ln of lines) {
    if (/^data\s*,/i.test(ln)) continue;
    const p = splitCSV(ln);
    const fuel = FUELS.find((x) => norm(x) === norm(p[2]));
    const litres = parseNum(p[3]);
    const total = parseNum(p[4]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p[0] || '') || !fuel || !(litres! > 0) || !(total! > 0)) { bad++; continue; }
    const carName = (p[9] || '').trim();
    let carId = activeCarId;
    if (carName) {
      const key = norm(carName);
      let id = carsByName.get(key);
      if (!id) {
        id = makeId();
        carsByName.set(key, id);
        newCars.push({ id, name: carName, icon: '🚗', color: '#0f766e', fuels: [...FUELS], tankL: null, archived: false });
      }
      carId = id;
    }
    const rec: Fill = {
      id: makeId(), carId, date: p[0], createdAt: now + records.length, station: (p[1] || '').trim(), fuel,
      litres: litres!, total: total!, km: parseNum(p[5]) || 0, full: !/^(n|não|nao|0|false)/i.test(p[6] || 'sim'),
    };
    const la = parseNum(p[7]);
    const lo = parseNum(p[8]);
    if (la != null && lo != null) { rec.lat = la; rec.lng = lo; }
    const k = fillKey(rec);
    if (seen.has(k)) { dup++; continue; }
    seen.add(k);
    records.push(rec);
  }
  return { records, newCars, bad, dup };
}

export function csvFileName(isoDate: string): string {
  return 'combustivel-' + isoDate + '.csv';
}
