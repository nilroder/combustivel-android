import { describe, it, expect } from 'vitest';
import { CSV_HEADER, toCSV, parseCSV, fillKey, csvFileName } from '../src/domain/csv';
import { emptyData } from '../src/domain/appdata';
import type { AppData, Car, Fill } from '../src/domain/types';

const mkId = () => { let i = 0; return () => 'n' + ++i; };
const fill = (carId: string, date: string, station: string, over: Partial<Fill> = {}): Fill => ({
  id: 'x' + Math.random(), carId, date, createdAt: 0, station, fuel: 'Álcool', litres: 10, total: 40, km: 100, full: true, ...over,
});
const car = (id: string, name: string, archived = false): Car => ({
  id, name, icon: '🚗', color: '#0f766e', fuels: ['Álcool', 'Gasolina', 'Gasolina Aditivada'], tankL: null, archived,
});
const strip = (f: Fill) => ({ carId: f.carId, date: f.date, station: f.station, fuel: f.fuel, litres: f.litres, total: f.total, km: f.km, full: f.full, lat: f.lat, lng: f.lng });
const base = (): AppData => { const d = emptyData(); return { ...d, cars: [car('c1', 'Meu carro')], activeCarId: 'c1' }; };

describe('csv v2', () => {
  it('header, quoting and car name', () => {
    expect(CSV_HEADER).toBe('data,posto,combustivel,litros,valor,km,tanque_cheio,lat,lng,carro');
    const d = base(); d.fills = [fill('c1', '2026-05-01', 'Posto "X"', { full: false })];
    expect(toCSV(d).split('\n')[1]).toBe('2026-05-01,"Posto ""X""","Álcool",10,40,100,nao,,,"Meu carro"');
    d.fills = [fill('zz', '2026-05-01', 'A')];
    expect(toCSV(d).split('\n')[1].endsWith(',,,""')).toBe(true);
  });

  it('round-trips 2 cars and creates the missing car', () => {
    const d = base(); d.cars.push(car('c2', 'Moto'));
    d.fills = [
      fill('c2', '2026-06-02', 'B', { lat: -23.5, lng: -46.6 }),
      fill('c1', '2026-06-01', 'A, "Z"', { fuel: 'Gasolina', litres: 30.5, total: 180.25 }),
    ];
    const text = toCSV(d);
    const target = base();
    const r = parseCSV(text, target, 'c1', mkId(), 0);
    expect(r.bad).toBe(0);
    expect(r.newCars.map((c) => c.name)).toEqual(['Moto']);
    const moto = r.newCars[0];
    const expected = [...d.fills].sort((a, b) => a.date.localeCompare(b.date)).map(strip)
      .map((f) => ({ ...f, carId: f.carId === 'c2' ? moto.id : f.carId }));
    expect(r.records.map(strip)).toEqual(expected);
    expect(target.cars.length).toBe(1);
  });

  it('v1 CSV with BOM goes to activeCarId', () => {
    const text = '﻿data,posto,combustivel,litros,valor,km,tanque_cheio,lat,lng\n2026-11-12,P,Álcool,40,160,300,sim,,';
    const r = parseCSV(text, base(), 'c1', mkId(), 5);
    expect(r.records.length).toBe(1);
    expect(r.records[0].carId).toBe('c1');
    expect(r.records[0].createdAt).toBe(5);
    expect(r.newCars).toEqual([]);
  });

  it('matches car name by norm, archived included, without recreating', () => {
    const d = base(); d.cars.push(car('c2', 'Velho', true));
    const r = parseCSV('2026-11-12,P,Álcool,40,160,300,sim,,,"meu CARRO"\n2026-11-13,P,Álcool,40,160,300,sim,,,velho', d, 'c1', mkId(), 0);
    expect(r.newCars).toEqual([]);
    expect(r.records.map((f) => f.carId)).toEqual(['c1', 'c2']);
  });

  it('two rows with the same new car name create one car', () => {
    const r = parseCSV('2026-11-12,P,Álcool,40,160,300,sim,,, Novo Carro \n2026-11-13,P,Álcool,41,165,300,sim,,,novo carro', base(), 'c1', mkId(), 0);
    expect(r.newCars.length).toBe(1);
    expect(r.newCars[0]).toMatchObject({ name: 'Novo Carro', icon: '🚗', color: '#0f766e', tankL: null, archived: false });
    expect(r.records[0].carId).toBe(r.newCars[0].id);
    expect(r.records[1].carId).toBe(r.newCars[0].id);
  });

  it('dedupe is per car', () => {
    const d = base(); d.cars.push(car('c2', 'Moto'));
    const row = (c: string) => `2026-11-12,P,Álcool,40,160,300,sim,,,${c}`;
    const r = parseCSV([row('Meu carro'), row('Moto'), row('Moto')].join('\n'), d, 'c1', mkId(), 0);
    expect(r.records.length).toBe(2);
    expect(r.dup).toBe(1);
    const again = parseCSV(row('Meu carro'), { ...d, fills: r.records }, 'c1', mkId(), 0);
    expect(again.dup).toBe(1);
    expect(fillKey(r.records[0]).endsWith('|c1')).toBe(true);
  });

  it('counts bad lines', () => {
    const text = [
      CSV_HEADER,
      '12/11/2026,P,Álcool,40,160,300,sim,,',
      '2026-11-12,P,Diesel,40,160,300,sim,,',
      '2026-11-12,P,Álcool,0,160,300,sim,,',
    ].join('\n');
    const r = parseCSV(text, base(), 'c1', mkId(), 0);
    expect(r.bad).toBe(3);
    expect(r.records.length).toBe(0);
  });

  it('keeps quoted station with comma and accents; fuel without accent; full flag', () => {
    const r = parseCSV('2026-11-12,"Posto São João, Centro","Alcool",42.5,198.9,410,não,-1,-2,', base(), 'c1', mkId(), 0);
    expect(r.records[0]).toMatchObject({ station: 'Posto São João, Centro', fuel: 'Álcool', full: false, lat: -1, lng: -2, carId: 'c1' });
  });

  it('csvFileName', () => {
    expect(csvFileName('2026-12-06')).toBe('combustivel-2026-12-06.csv');
  });
});
