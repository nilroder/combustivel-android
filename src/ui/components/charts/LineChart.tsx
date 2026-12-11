import { useState } from 'react';
import { nice, onActivate, tickLabels } from './axis';
import { ChartTip } from './ChartTip';

export interface Point { x: number; y: number; color: string; series?: string; text: string }

/**
 * Points on a numeric x axis (v1 `chartKmL`). With `lines`, points of the same series are joined.
 * `refs` are dashed horizontal reference lines (e.g. a fuel's average). Tap a point to see its value.
 */
export function LineChart({ data, ariaLabel, xLabels, refs = [], lines = false }: {
  data: Point[]; ariaLabel: string; xLabels: [string, string]; refs?: { y: number; color: string }[]; lines?: boolean;
}) {
  const [sel, setSel] = useState<number | null>(null);
  if (!data.length) return null;
  const cur = sel != null && sel < data.length ? sel : null;
  const W = 360, H = 230, l = 40, r = 10, t = 12, b = 28;
  const ys = data.map((p) => p.y).concat(refs.map((v) => v.y));
  const ticks = nice(Math.min(...ys), Math.max(...ys));
  const labels = tickLabels(ticks);
  const lo = ticks[0], hi = ticks[ticks.length - 1];
  const x0 = Math.min(...data.map((p) => p.x)), x1 = Math.max(...data.map((p) => p.x));
  const x = (v: number) => l + (x1 === x0 ? (W - l - r) / 2 : ((v - x0) * (W - l - r)) / (x1 - x0));
  const y = (v: number) => t + (H - t - b) * (1 - (v - lo) / (hi - lo || 1));
  const series = lines ? [...new Set(data.map((p) => p.series ?? ''))] : [];
  return (
    <div className="chart">
      <ChartTip text={cur != null ? data[cur].text : null} />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        {ticks.map((v, i) => (
          <g key={v}>
            <line x1={l} x2={W - r} y1={y(v)} y2={y(v)} stroke="var(--app-line)" />
            <text x={l - 6} y={y(v) + 4} textAnchor="end">{labels[i]}</text>
          </g>
        ))}
        {refs.map((v, i) => (
          <line key={i} x1={l} x2={W - r} y1={y(v.y)} y2={y(v.y)} stroke={v.color} strokeDasharray="4 4" strokeWidth={1.5} opacity={0.8} />
        ))}
        {series.map((s) => {
          const pts = data.filter((p) => (p.series ?? '') === s).sort((a, c) => a.x - c.x);
          return pts.length > 1 && (
            <polyline key={s} points={pts.map((p) => `${x(p.x)},${y(p.y)}`).join(' ')} fill="none"
              stroke={pts[0].color} strokeWidth={2} strokeLinejoin="round" opacity={0.85} />
          );
        })}
        {data.map((p, i) => {
          const pick = () => setSel(i === cur ? null : i);
          return (
            <g key={i} className="mark" role="button" tabIndex={0} aria-label={p.text} onClick={pick} onKeyDown={onActivate(pick)}>
              <circle cx={x(p.x)} cy={y(p.y)} r={11} fill="transparent" />
              <circle cx={x(p.x)} cy={y(p.y)} r={cur === i ? 6.5 : 4.5} fill={p.color} stroke="var(--app-card)" strokeWidth={1.5} />
            </g>
          );
        })}
        <text x={l} y={H - 8}>{xLabels[0]}</text>
        {x1 > x0 && <text x={W - r} y={H - 8} textAnchor="end">{xLabels[1]}</text>}
      </svg>
    </div>
  );
}
