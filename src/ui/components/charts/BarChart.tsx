import { useState } from 'react';
import { nice, onActivate, tickLabels } from './axis';
import { ChartTip } from './ChartTip';

export interface Bar { label: string; value: number; text: string }

/** Vertical bars with a zero baseline (v1 `chartMonths`). Tap a bar to see its value. */
export function BarChart({ data, ariaLabel, color = 'var(--ion-color-primary)' }: { data: Bar[]; ariaLabel: string; color?: string }) {
  const [sel, setSel] = useState<number | null>(null);
  if (!data.length) return null;
  const cur = sel != null && sel < data.length ? sel : null;
  const W = 360, H = 200, l = 44, r = 8, t = 14, b = 26;
  const ticks = nice(0, Math.max(...data.map((a) => a.value), 0));
  const labels = tickLabels(ticks);
  const hi = ticks[ticks.length - 1] || 1;
  const y = (v: number) => t + (H - t - b) * (1 - v / hi);
  const bw = (W - l - r) / data.length;
  return (
    <div className="chart">
      <ChartTip text={cur != null ? data[cur].label + ': ' + data[cur].text : null} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        {ticks.map((v, i) => (
          <g key={v}>
            <line x1={l} x2={W - r} y1={y(v)} y2={y(v)} stroke="var(--app-line)" />
            <text x={l - 6} y={y(v) + 4} textAnchor="end">{labels[i]}</text>
          </g>
        ))}
        {data.map((a, i) => {
          const bx = l + i * bw + bw * 0.18, w = bw * 0.64, pick = () => setSel(i === cur ? null : i);
          return (
            <g key={i} className="mark" role="button" tabIndex={0} aria-label={a.label + ': ' + a.text}
              onClick={pick} onKeyDown={onActivate(pick)}>
              <rect x={l + i * bw} y={t} width={bw} height={H - t - b} fill="transparent" />
              <rect x={bx} y={y(Math.max(a.value, 0))} width={w} height={Math.max(0, y(0) - y(Math.max(a.value, 0)))} rx={4}
                fill={color} opacity={cur == null || cur === i ? 1 : 0.45} />
              <text x={bx + w / 2} y={H - 8} textAnchor="middle">{a.label}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
