import { describe, expect, it } from 'vitest';
import { annualSvg } from '../src/ui/annualImage';
import type { AnnualSummary } from '../src/domain/reports/annual';

const summary: AnnualSummary = {
  ok: true, year: 2031, spend: 4321.5, litres: 812.4, km: 9876, kmL: 12.16, avgPpl: 5.32,
  topMonth: { month: '2031-07', spend: 612.3 }, topStation: { name: 'Posto Alfa', visits: 9 },
};

describe('annualSvg', () => {
  it('is a 1080×1350 SVG with the year, the spend in R$ and the label', () => {
    const svg = annualSvg(summary, 'Carro Teste', false);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('width="1080"');
    expect(svg).toContain('height="1350"');
    expect(svg).toContain('2031');
    expect(svg).toContain('R$ 4.321,50');
    expect(svg).toContain('Carro Teste');
    expect(svg).toContain('Posto Alfa');
    expect(svg).not.toContain('NaN');
  });

  it('has no NaN without km/L or station, and escapes XML in names', () => {
    const svg = annualSvg({ ...summary, kmL: null, topStation: { name: 'A & B <Posto>', visits: 1 } }, 'Eu & "você"', true);
    expect(svg).not.toContain('NaN');
    expect(svg).not.toContain('undefined');
    expect(svg).toContain('A &amp; B &lt;Posto&gt;');
    expect(svg).toContain('Eu &amp; &quot;você&quot;');
    expect(annualSvg({ ...summary, topStation: null }, 'X', false)).not.toContain('NaN');
  });

  it('uses the dark palette when dark is true', () => {
    expect(annualSvg(summary, 'X', true)).toContain('#101412');
    expect(annualSvg(summary, 'X', false)).toContain('#f4f6f4');
  });

  it('embeds no external fonts or images', () => {
    const svg = annualSvg(summary, 'X', false);
    expect(svg).not.toMatch(/<image|@import|url\(|href=/);
  });
});
