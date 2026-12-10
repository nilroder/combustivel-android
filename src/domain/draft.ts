import type { AnalyzedFill, Fill } from './types';
import { analyze } from './cycles';

export function checkDraft(existing: Fill[], draft: Fill): { warnings: string[]; fill: AnalyzedFill | undefined; all: ReturnType<typeof analyze> } {
  const w: string[] = [];
  if (draft.litres > 0 && draft.total > 0) {
    const p = draft.total / draft.litres;
    if (p < 2 || p > 15) w.push('R$ ' + p.toFixed(2).replace('.', ',') + ' por litro parece fora do normal. Confira valor e litros.');
  }
  if (draft.litres > 120) w.push('Mais de 120 litros num abastecimento? Confira o valor digitado.');
  if (draft.km > 1500) w.push('Mais de 1.500 km num tanque? Confira os km rodados.');
  const a = analyze(existing.filter((x) => x.id !== draft.id).concat([draft]));
  const me = a.fills.find((x) => x.id === draft.id);
  if (me && me.cycle && me.cycle.ok && me.cycle.kmL != null && (me.cycle.kmL < 4 || me.cycle.kmL > 25)) {
    w.push('Deu ' + me.cycle.kmL.toFixed(1).replace('.', ',') + ' km/L, o que é pouco provável. Confira km e litros.');
  }
  return { warnings: w, fill: me, all: a };
}

export function lastOdo(fills: Fill[], excludeId?: string): number | null {
  const l = analyze(fills.filter((x) => x.id !== excludeId)).fills.filter((x) => (x.odo as number) > 0);
  return l.length ? (l[l.length - 1].odo as number) : null;
}
