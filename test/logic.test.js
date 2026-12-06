const test = require('node:test');
const assert = require('node:assert/strict');
const orig = require('./fixtures/artifact-logic.js');
const L = require('../www/logic.js');

let n = 0;
const rec = (date, station, fuel, litres, total, km, full = true, extra = {}) =>
  Object.assign({ id: 'r' + (++n), date, createdAt: n, station, fuel, litres, total, km, full }, extra);

// Álcool: Posto A (3 grafias), Posto B, Posto São João, Centro; 4+ ciclos válidos por posto.
const SAMPLE = [
  rec('2026-01-01', 'Posto A', 'Álcool', 40, 160, 0),            // baseline
  rec('2026-01-05', 'Posto A', 'Álcool', 38, 152, 300),
  rec('2026-01-10', 'posto a ', 'Álcool', 39, 156, 305),
  rec('2026-01-15', 'Posto B', 'Álcool', 40, 164, 290),
  rec('2026-01-20', 'Posto B', 'Álcool', 41, 168, 300),
  rec('2026-01-25', 'Posto São João, Centro', 'Álcool', 40, 170, 270),
  rec('2026-01-30', 'Posto São João, Centro', 'Álcool', 39, 166, 265),
  rec('2026-02-03', 'Posto A', 'Álcool', 38, 152, 298),
  rec('2026-02-07', 'Posto B', 'Álcool', 40, 164, 295),
  rec('2026-02-11', 'Posto São João, Centro', 'Álcool', 40, 172, 262),
  rec('2026-02-15', 'Posto A', 'Álcool', 39, 156, 303),
  rec('2026-02-19', 'Posto B', 'Álcool', 40, 164, 292),
  rec('2026-02-23', 'Posto São João, Centro', 'Álcool', 41, 176, 268),
  // parcial no meio de um ciclo
  rec('2026-03-01', 'Posto A', 'Álcool', 15, 60, 120, false, { lat: -23.5, lng: -46.6 }),
  rec('2026-03-03', 'Posto A', 'Álcool', 25, 100, 180),
  // km:0 fora do primeiro
  rec('2026-03-08', 'Posto B', 'Álcool', 40, 164, 0),
  // troca de combustível dentro de um ciclo
  rec('2026-03-12', 'Posto A', 'Gasolina', 20, 120, 150, false),
  rec('2026-03-15', 'Posto B', 'Álcool', 20, 82, 140),
  // Gasolina
  rec('2026-03-20', 'Posto A', 'Gasolina', 35, 210, 400, true, { lat: -23.5001, lng: -46.6001 }),
  rec('2026-03-25', 'Posto B', 'Gasolina', 36, 216, 410),
  rec('2026-03-30', 'Posto A', 'Gasolina', 35, 210, 405),
];

const plain = (v) => JSON.parse(JSON.stringify(v, (k, x) => (x instanceof Set ? [...x] : x)));
const setsToArr = (v) => plain(v);

test('logic.js matches artifact', () => {
  const a1 = L.analyze(SAMPLE), a0 = orig.analyze(SAMPLE);
  assert.ok(a0.cycles.length >= 10, 'amostra deve gerar ciclos');
  assert.deepStrictEqual(setsToArr(a1), setsToArr(a0));
  assert.deepStrictEqual(setsToArr(L.fuelStats(a1.cycles)), setsToArr(orig.fuelStats(a0.cycles)));
  assert.deepStrictEqual(setsToArr(L.stationStats(a1.fills, a1.cycles)), setsToArr(orig.stationStats(a0.fills, a0.cycles)));
  assert.deepStrictEqual(setsToArr(L.monthly(SAMPLE)), setsToArr(orig.monthly(SAMPLE)));
  const draft = rec('2026-04-02', 'Posto C', 'Álcool', 30, 120, 330);
  draft.id = '__draft__';
  assert.deepStrictEqual(setsToArr(L.checkDraft(SAMPLE, draft)), setsToArr(orig.checkDraft(SAMPLE, draft)));
  const bad = Object.assign({}, draft, { litres: 130, total: 100, km: 2000 });
  assert.deepStrictEqual(setsToArr(L.checkDraft(SAMPLE, bad)), setsToArr(orig.checkDraft(SAMPLE, bad)));
});

test('logic.js exporta as mesmas funções auxiliares', () => {
  assert.deepStrictEqual(L.FUELS, orig.FUELS);
  assert.deepStrictEqual(L.DEFAULTS, orig.DEFAULTS);
  assert.equal(typeof L.FUEL_VAR, 'object');
  assert.equal(L.norm('  Posto  São João '), orig.norm('  Posto  São João '));
  assert.equal(L.distM(-23.5, -46.6, -23.5001, -46.6001), orig.distM(-23.5, -46.6, -23.5001, -46.6001));
  const a = L.analyze(SAMPLE);
  assert.deepStrictEqual(L.nearestStation(a.fills, -23.5, -46.6, 150), orig.nearestStation(a.fills, -23.5, -46.6, 150));
  assert.deepStrictEqual(setsToArr(L.sumC(a.cycles)), setsToArr(orig.sumC(a.cycles)));
  assert.equal(L.cvOf(a.cycles.filter((c) => c.valid)), orig.cvOf(a.cycles.filter((c) => c.valid)));
  assert.equal(typeof L.byDate, 'function');
});

test('parseNum', () => {
  assert.strictEqual(L.parseNum('1.234,56'), 1234.56);
  assert.strictEqual(L.parseNum('R$ 198,90'), 198.9);
  assert.strictEqual(L.parseNum('42.5'), 42.5);
  assert.strictEqual(L.parseNum(''), null);
  assert.strictEqual(L.parseNum('abc'), null);
});

test('amostra cobre os casos exigidos', () => {
  const a = orig.analyze(SAMPLE);
  assert.ok(a.fills.some((f) => f.pending), 'parcial');
  assert.ok(a.cycles.some((c) => !c.ok), 'km 0');
  assert.ok(a.cycles.some((c) => !c.pure), 'troca de combustível');
  for (const key of ['posto a', 'posto b', 'posto sao joao, centro']) {
    const n = a.cycles.filter((c) => c.valid && c.fuel === 'Álcool' && c.key === key).length;
    assert.ok(n >= 4, key + ' tem ' + n + ' ciclos válidos');
  }
});

// ---- Task 2: CSV, importação, botão voltar ----
const ids = () => { let i = 0; return () => 'n' + (++i); };

test('toCSV header and quoting', () => {
  const lines = L.toCSV(SAMPLE).split('\n');
  assert.equal(lines[0], 'data,posto,combustivel,litros,valor,km,tanque_cheio,lat,lng');
  const q = L.toCSV([rec('2026-05-01', 'Posto "X"', 'Álcool', 10, 40, 100, false)]).split('\n')[1];
  assert.equal(q, '2026-05-01,"Posto ""X""","Álcool",10,40,100,nao,,');
  const ord = L.toCSV([rec('2026-06-02', 'B', 'Álcool', 1, 1, 1), rec('2026-06-01', 'A', 'Álcool', 1, 1, 1)]).split('\n');
  assert.ok(ord[1].startsWith('2026-06-01') && ord[2].startsWith('2026-06-02'));
});

test('parseCSV round-trip', () => {
  const r = L.parseCSV(L.toCSV(SAMPLE), [], ids(), 0);
  assert.equal(r.bad, 0);
  assert.deepEqual(new Set(r.records.map(L.fillKey)), new Set(SAMPLE.map(L.fillKey)));
});

test('parseCSV keeps quoted station with comma and accents', () => {
  const r = L.parseCSV('2026-11-12,"Posto São João, Centro","Álcool",42.5,198.9,410,sim,,', [], ids(), 100);
  assert.equal(r.records.length, 1);
  const f = r.records[0];
  assert.equal(f.station, 'Posto São João, Centro');
  assert.equal(f.fuel, 'Álcool');
  assert.equal(f.full, true);
  assert.equal(f.createdAt, 100);
  assert.equal(f.lat, undefined);
});

test('parseCSV skips duplicates', () => {
  const text = L.toCSV(SAMPLE);
  const first = L.parseCSV(text, [], ids(), 0);
  const again = L.parseCSV(text, first.records, ids(), 0);
  assert.equal(again.records.length, 0);
  assert.equal(again.dup, first.records.length);
  const line = '2026-11-12,Posto Z,Gasolina,40,240,300,sim,,';
  const twice = L.parseCSV(line + '\n' + line, [], ids(), 0);
  assert.equal(twice.records.length, 1);
  assert.equal(twice.dup, 1);
});

test('parseCSV counts bad lines', () => {
  const text = [
    'data,posto,combustivel,litros,valor,km,tanque_cheio,lat,lng',
    '12/11/2026,P,Álcool,40,160,300,sim,,',
    '2026-11-12,P,Diesel,40,160,300,sim,,',
    '2026-11-12,P,Álcool,0,160,300,sim,,',
  ].join('\n');
  const r = L.parseCSV(text, [], ids(), 0);
  assert.equal(r.bad, 3);
  assert.equal(r.records.length, 0);
});

test('parseCSV accepts fuel without accent', () => {
  const r = L.parseCSV('2026-11-12,P,Alcool,40,160,300,nao,-23.5,-46.6\n2026-11-13,P,Alcool,41,165,300,não,,', [], ids(), 0);
  assert.equal(r.records.length, 2);
  assert.equal(r.records[0].fuel, 'Álcool');
  assert.equal(r.records[0].full, false);
  assert.equal(r.records[1].full, false);
  assert.equal(r.records[0].lat, -23.5);
  assert.equal(r.records[0].lng, -46.6);
  assert.equal(r.records[1].createdAt, 1);
});

test('csvFileName', () => {
  assert.equal(L.csvFileName('2026-12-06'), 'combustivel-2026-12-06.csv');
});

test('backAction', () => {
  assert.equal(L.backAction({ editing: 'x', tab: 'reg' }), 'cancelEdit');
  assert.equal(L.backAction({ editing: 'x', tab: 'his' }), 'cancelEdit');
  assert.equal(L.backAction({ editing: null, tab: 'pan' }), 'toReg');
  assert.equal(L.backAction({ editing: null, tab: 'reg' }), 'exit');
});

test('parseCSV strips a leading UTF-8 BOM', () => {
  const r = L.parseCSV('﻿' + L.toCSV(SAMPLE), [], ids(), 0);
  assert.equal(r.bad, 0);
  assert.equal(r.records.length, SAMPLE.length);
});
