/** The value label above a chart: the tapped mark's text, or a hint. */
export function ChartTip({ text }: { text: string | null }) {
  return (
    <div className={'chart-tip' + (text ? ' on' : '')} aria-live="polite">
      {text ?? 'Toque no gráfico para ver o valor.'}
    </div>
  );
}
