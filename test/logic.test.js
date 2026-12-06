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
