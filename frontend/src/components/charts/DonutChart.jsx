import useTooltip from './useTooltip';
import './charts.css';

const SIZE = 170;
const R = 70;
const STROKE = 28;
const C = 2 * Math.PI * R;

/** Donut for a part-to-whole of two slices. slices: [{ name, value, cls }] (cls: 'viz-s1' | 'viz-s2'). Legend carries name + value + share. */
export default function DonutChart({ slices, centerLabel }) {
  const { rootRef, tip, show, hide } = useTooltip();
  const total = slices.reduce((s, x) => s + x.value, 0);
  const GAP = total > 0 && slices.filter((s) => s.value > 0).length > 1 ? 3 : 0;
  const arcs = slices.map((s, i) => ({ ...s, start: slices.slice(0, i).reduce((sum, x) => sum + x.value, 0) }));

  return (
    <div className="viz-root viz-donut-wrap" ref={rootRef}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${centerLabel}: ${slices.map((s) => `${s.name} ${s.value}`).join(', ')}`}>
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="var(--viz-grid)" strokeWidth={STROKE} />
        {total > 0 &&
          arcs.map((s) => {
            const len = (s.value / total) * C;
            const offset = (s.start / total) * C;
            const dash = Math.max(len - GAP, 0);
            return (
              <circle
                key={s.name}
                className="viz-slice-ring"
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                fill="none"
                stroke={s.cls === 'viz-s2' ? 'var(--viz-series-2)' : 'var(--viz-series-1)'}
                strokeWidth={STROKE}
                strokeDasharray={`${dash} ${C - dash}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                onMouseMove={(e) => show(e, { title: s.name, rows: [{ cls: s.cls, name: 'Shops', value: `${s.value} (${Math.round((s.value / total) * 100)}%)` }] })}
                onMouseLeave={hide}
              />
            );
          })}
        <text className="viz-donut-center" x={SIZE / 2} y={SIZE / 2 + 6} textAnchor="middle">{total}</text>
        <text className="viz-donut-sub" x={SIZE / 2} y={SIZE / 2 + 24} textAnchor="middle">{centerLabel}</text>
      </svg>
      <div>
        <div className="viz-legend flex-column">
          {slices.map((s) => (
            <span className="viz-legend-item" key={s.name}>
              <span className={`viz-swatch ${s.cls}`} />
              {s.name}
              <span className="val">{s.value}{total > 0 ? ` · ${Math.round((s.value / total) * 100)}%` : ''}</span>
            </span>
          ))}
        </div>
      </div>
      {tip && (
        <div className="viz-tooltip" style={{ left: tip.x, top: tip.y }}>
          <div className="viz-tooltip-title">{tip.content.title}</div>
          {tip.content.rows.map((r) => (
            <div className="viz-tooltip-row" key={r.name}>
              <span className={`viz-swatch ${r.cls}`} />
              {r.name}
              <strong>{r.value}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
