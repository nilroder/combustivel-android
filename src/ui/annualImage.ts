import type { AnnualSummary } from '../domain/reports/annual';
import { brl, monthName, nf } from './format';

const W = 1080;
const H = 1350;

const PALETTE = {
  light: { bg: '#f4f6f4', card: '#ffffff', ink: '#16201b', mute: '#5b6a62', line: '#e1e7e3', acc: '#0f766e', accInk: '#ffffff' },
  dark: { bg: '#101412', card: '#1a201d', ink: '#e8eee9', mute: '#9aa9a0', line: '#2a332e', acc: '#3db5a5', accInk: '#052019' },
};
const FONT = 'system-ui, -apple-system, Roboto, sans-serif';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/** The shareable year summary as a self-contained 1080×1350 SVG (no external fonts or images). */
export function annualSvg(s: AnnualSummary, label: string, dark: boolean): string {
  const p = dark ? PALETTE.dark : PALETTE.light;
  const text = (x: number, y: number, size: number, fill: string, body: string, weight = 400, anchor = 'start') =>
    `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(body)}</text>`;

  const stats: [string, string][] = [
    ['Litros', nf(s.litres, 1) + ' L'],
    ['Distância', nf(s.km, 0) + ' km'],
  ];
  if (s.kmL != null) stats.push(['Consumo médio', nf(s.kmL, 1) + ' km/L']);
  stats.push(['Preço médio do litro', brl(s.avgPpl)]);

  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">`;
  out += `<rect width="${W}" height="${H}" fill="${p.bg}"/>`;
  out += `<rect width="${W}" height="300" fill="${p.acc}"/>`;
  out += text(80, 130, 44, p.accInk, 'Combustível', 600);
  out += text(80, 220, 80, p.accInk, `Resumo ${s.year}`, 800);
  out += text(80, 270, 38, p.accInk, cut(label, 40), 500);

  // Spend card
  out += `<rect x="60" y="340" width="${W - 120}" height="230" rx="36" fill="${p.card}" stroke="${p.line}" stroke-width="2"/>`;
  out += text(110, 420, 34, p.mute, 'GASTO TOTAL', 650);
  out += text(110, 525, 96, p.ink, brl(s.spend), 800);

  // Stats grid: 2 columns
  const cw = (W - 120 - 30) / 2;
  stats.forEach(([k, v], i) => {
    const x = 60 + (i % 2) * (cw + 30);
    const y = 610 + Math.floor(i / 2) * 200;
    out += `<rect x="${x}" y="${y}" width="${cw}" height="170" rx="30" fill="${p.card}" stroke="${p.line}" stroke-width="2"/>`;
    out += text(x + 40, y + 62, 30, p.mute, k, 600);
    out += text(x + 40, y + 132, 54, p.ink, v, 750);
  });

  // Highlights
  const y0 = 610 + Math.ceil(stats.length / 2) * 200;
  const rows: [string, string][] = [['Mês mais caro', `${monthName(s.topMonth.month)} · ${brl(s.topMonth.spend)}`]];
  if (s.topStation) {
    rows.push(['Posto mais visitado', `${cut(s.topStation.name, 24)} · ${s.topStation.visits} ${s.topStation.visits === 1 ? 'visita' : 'visitas'}`]);
  }
  out += `<rect x="60" y="${y0}" width="${W - 120}" height="${rows.length * 110 + 30}" rx="30" fill="${p.card}" stroke="${p.line}" stroke-width="2"/>`;
  rows.forEach(([k, v], i) => {
    const y = y0 + 60 + i * 110;
    out += text(100, y, 30, p.mute, k, 600);
    out += text(100, y + 50, 40, p.ink, v, 700);
  });

  out += text(W / 2, H - 50, 28, p.mute, 'Gerado pelo app Combustível', 500, 'middle');
  return out + '</svg>';
}

/** Renders an SVG string to a PNG (base64, no data: prefix) on a canvas. Browser only. */
export function svgToPngBase64(svg: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => reject(new Error('svg-timeout')), 10000);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('no-canvas');
        ctx.drawImage(img, 0, 0, W, H);
        const url = canvas.toDataURL('image/png');
        const b64 = url.slice(url.indexOf(',') + 1);
        if (!url.startsWith('data:image/png') || !b64) throw new Error('no-png');
        resolve(b64);
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => { clearTimeout(timer); reject(new Error('svg-load')); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
