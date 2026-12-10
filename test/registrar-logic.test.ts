import { describe, expect, it } from 'vitest';
import type { Fill } from '../src/domain/types';
import { kmAfterCarChange, kmFromOdo, resultSummary, stationChips, stationNames, validateDraft } from '../src/ui/pages/registrarLogic';

let n = 0;
const fill = (carId: string, date: string, extra: Partial<Fill> = {}): Fill => ({
  id: `f${++n}`, carId, date, createdAt: n, station: 'Posto Teste', fuel: 'Gasolina',
  litres: 40, total: 240, km: 400, full: true, ...extra,
});
const draft = (extra: Partial<Parameters<typeof validateDraft>[0]> = {}) => ({
  id: '__draft__', carId: 'A', station: 'Posto Teste', litres: 40, total: 240, km: 400, ...extra,
});

describe('validateDraft', () => {
  it('aceita um rascunho completo', () => {
    expect(validateDraft(draft(), [fill('A', '2026-01-01')])).toEqual([]);
  });

  it('dá as mensagens da v1 na ordem', () => {
    const errs = validateDraft(draft({ station: '  ', litres: null, total: 0, km: null }), [fill('A', '2026-01-01')]);
    expect(errs).toEqual([
      'Informe o posto.',
      'Informe os litros da bomba.',
      'Informe o valor pago.',
      'Informe os km rodados (ou o odômetro).',
    ]);
  });

  it('não exige km no primeiro abastecimento do carro, mesmo com abastecimentos de outros carros', () => {
    const all = [fill('B', '2026-01-01'), fill('B', '2026-01-15')];
    expect(validateDraft(draft({ km: null }), all)).toEqual([]);
    expect(validateDraft(draft({ carId: 'B', km: null }), all)).toEqual(['Informe os km rodados (ou o odômetro).']);
  });

  it('ao editar o único abastecimento do carro, o km continua opcional', () => {
    const only = fill('A', '2026-01-01', { km: 0 });
    expect(validateDraft(draft({ id: only.id, km: null }), [only])).toEqual([]);
  });
});

describe('kmFromOdo', () => {
  it('calcula a diferença do odômetro', () => {
    expect(kmFromOdo(84350, 84000)).toBe(350);
  });
  it('é null quando o odômetro não passa do anterior ou falta', () => {
    expect(kmFromOdo(84000, 84000)).toBeNull();
    expect(kmFromOdo(83000, 84000)).toBeNull();
    expect(kmFromOdo(84350, null)).toBeNull();
    expect(kmFromOdo(null, 84000)).toBeNull();
  });
});

describe('stationChips', () => {
  it('junta nomes iguais por norm, mais recente primeiro, com o nome mais recente', () => {
    const fills = [
      fill('A', '2026-01-01', { station: 'Posto  X' }),
      fill('B', '2026-01-05', { station: 'Posto Y' }),
      fill('A', '2026-01-10', { station: 'posto x' }),
      fill('B', '2026-01-12', { station: '' }),
    ];
    expect(stationChips(fills)).toEqual(['posto x', 'Posto Y']);
  });
  it('limita a 6 chips, mas a lista de nomes tem todos', () => {
    const fills = Array.from({ length: 8 }, (_, i) => fill('A', `2026-02-0${i + 1}`, { station: `Posto ${i + 1}` }));
    expect(stationChips(fills)).toEqual(['Posto 8', 'Posto 7', 'Posto 6', 'Posto 5', 'Posto 4', 'Posto 3']);
    expect(stationNames(fills)).toHaveLength(8);
  });
});

describe('resultSummary', () => {
  it('primeiro tanque cheio é ponto de partida', () => {
    const f = fill('A', '2026-03-01', { km: 0 });
    expect(resultSummary([f], f.id, false)).toEqual({ title: 'Abastecimento salvo', kind: 'baseline' });
  });

  it('abastecimento parcial fica pendente; edição muda o título', () => {
    const a = fill('A', '2026-03-01');
    const b = fill('A', '2026-03-05', { full: false });
    expect(resultSummary([a, b], b.id, true)).toEqual({ title: 'Alterações salvas', kind: 'pending' });
  });

  it('ciclo sem km não calcula', () => {
    const a = fill('A', '2026-03-01');
    const b = fill('A', '2026-03-05', { full: false, km: 0 });
    const c = fill('A', '2026-03-09');
    expect(resultSummary([a, b, c], c.id, false).kind).toBe('nokm');
  });

  it('ciclo fechado traz km/L, custo e a comparação com a média anterior', () => {
    const fills = [
      fill('A', '2026-04-01'),
      fill('A', '2026-04-08', { km: 400, litres: 40, total: 240 }), // 10 km/L
      fill('A', '2026-04-15', { km: 440, litres: 40, total: 240 }), // 11 km/L
      fill('A', '2026-04-22', { km: 380, litres: 40, total: 240 }), // 9,5 km/L
      fill('B', '2026-04-23', { km: 900, litres: 30, total: 180 }), // outro carro não entra
    ];
    const last = fills[3];
    const r = resultSummary(fills, last.id, false);
    expect(r.kind).toBe('cycle');
    if (r.kind !== 'cycle') return;
    expect(r.kmL).toBeCloseTo(9.5);
    expect(r.km).toBe(380);
    expect(r.litres).toBe(40);
    expect(r.rkm).toBeCloseTo(240 / 380);
    expect(r.pricePerL).toBeCloseTo(6);
    expect(r.pure).toBe(true);
    expect(r.compare).not.toBeNull();
    expect(r.compare!.refKmL).toBeCloseTo(840 / 80);
    expect(r.compare!.diff).toBeCloseTo(9.5 / 10.5 - 1);
    expect(r.compare!.tone).toBe('bad');
    expect(r.fuel).toBe('Gasolina');
  });

  it('sem ciclo anterior do combustível não compara', () => {
    const fills = [fill('A', '2026-05-01'), fill('A', '2026-05-08')];
    const r = resultSummary(fills, fills[1].id, false);
    expect(r.kind === 'cycle' && r.compare).toBeNull();
  });

  it('troca de combustível no ciclo: sem comparação e pure = false', () => {
    const fills = [
      fill('A', '2026-06-01', { fuel: 'Álcool' }),
      fill('A', '2026-06-08'),
      fill('A', '2026-06-15'),
    ];
    const r = resultSummary(fills, fills[1].id, false);
    expect(r.kind).toBe('cycle');
    if (r.kind !== 'cycle') return;
    expect(r.pure).toBe(false);
    expect(r.compare).toBeNull();
  });
});

describe('kmAfterCarChange', () => {
  const fmt = (n: number) => String(n);
  it('leaves a manual km alone', () => {
    expect(kmAfterCarChange(false, '300', 1000, 500, fmt)).toEqual({ km: '300', kmAuto: false });
  });
  it('recomputes an auto km from the new car', () => {
    expect(kmAfterCarChange(true, '100', 1000, 700, fmt)).toEqual({ km: '300', kmAuto: true });
  });
  it('clears an auto km when the new car has no usable odometer', () => {
    expect(kmAfterCarChange(true, '100', 1000, null, fmt)).toEqual({ km: '', kmAuto: false });
    expect(kmAfterCarChange(true, '100', 1000, 1200, fmt)).toEqual({ km: '', kmAuto: false });
  });
});
