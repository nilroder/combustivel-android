import { useState } from 'react';
import { onActivate } from './axis';
import { ChartTip } from './ChartTip';

export interface HBar { label: string; value: number; text: string; color: string }

/** Horizontal bars, one row per item, with optional dashed reference lines (v1 `hbars`). Tap a row to see its value. */
export function HBarChart({ data, ariaLabel, refs = [], refLabel = String }: {
  data: HBar[]; ariaLabel: string; refs?: number[]; refLabel?: (v: number) => string;
}) {
  const [sel, setSel] = useState<number | null>(null);
  if (!data.length) return null;
  const cur = sel != null && sel < data.length ? sel : null;
  const W = 360, l = 8, r = 8, rowH = 46, top = refs.length ? 18 : 4, H = top + data.length * rowH + 4;
  let lo = 0, hi = 0;
  for (const v of data.map((i) => i.value).concat(refs)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const span = hi - lo || 1;
  lo -= lo < 0 ? span * 0.3 : 0;
  hi += hi > 0 ? span * 0.3 : 0;
  const x = (v: number) => l + ((v - lo) / (hi - lo || 1)) * (W - l - r), z = x(0);
  return (
    <div className="chart">
      <ChartTip text={cur != null ? data[cur].label + ': ' + data[cur].text : null} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        {refs.map((v) => (
          <g key={v}>
            <line x1={x(v)} x2={x(v)} y1={top} y2={H - 2} stroke="var(--app-line)" strokeDasharray="3 3" />
            <text x={x(v)} y={11} textAnchor="middle">{refLabel(v)}</text>
          </g>
        ))}
        <line x1={z} x2={z} y1={top} y2={H - 2} stroke="var(--app-line)" />
        {data.map((it, i) => {
          const y0 = top + i * rowH, x1 = x(it.value), bx = Math.min(z, x1), bw = Math.max(2, Math.abs(x1 - z)), pos = it.value >= 0;
          const pick = () => setSel(i === cur ? null : i);
          return (
            <g key={i} className="mark" role="button" tabIndex={0} aria-label={it.label + ': ' + it.text}
              onClick={pick} onKeyDown={onActivate(pick)}>
              <rect x={0} y={y0} width={W} height={rowH} fill="transparent" />
              <text className="t" x={l} y={y0 + 13}>{it.label.length > 44 ? it.label.slice(0, 43) + '…' : it.label}</text>
              <rect x={bx} y={y0 + 19} width={bw} height={16} rx={4} fill={it.color} opacity={cur == null || cur === i ? 1 : 0.45} />
              <text className="v" x={pos ? bx + bw + 6 : bx - 6} y={y0 + 31} textAnchor={pos ? 'start' : 'end'}>{it.text}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
