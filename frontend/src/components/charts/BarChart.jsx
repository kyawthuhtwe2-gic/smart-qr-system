import useTooltip from './useTooltip';
import './charts.css';

const W = 520;
const H = 260;
const M = { top: 20, right: 16, bottom: 28, left: 32 };

const niceMax = (v) => Math.max(4, Math.ceil(v / 4) * 4);

/** Vertical bars with a 4px rounded top, anchored to the baseline. points: [{ label, value }] */
export default function BarChart({ points, seriesLabel, colorClass = 'viz-bar' }) {
  const { rootRef, tip, show, hide } = useTooltip();
  const max = niceMax(Math.max(...points.map((p) => p.value), 0));
  const iw = W - M.left - M.right;
  const ih = H - M.top - M.bottom;
  const slot = iw / points.length;
  const bw = Math.min(40, slot * 0.6);
  const y = (v) => M.top + ih - (v / max) * ih;
  const ticks = [0, 1, 2, 3, 4].map((t) => (max / 4) * t);
  const swatch = colorClass === 'viz-bar-2' ? 'viz-s2' : 'viz-s1';

  const barPath = (cx, v) => {
    const h = ih - (y(v) - M.top);
    if (h <= 0) {
      return '';
    }
    const r = Math.min(4, h, bw / 2);
    const x0 = cx - bw / 2;
    const top = y(v);
    const base = M.top + ih;
    return `M${x0},${base} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + bw - r} Q${x0 + bw},${top} ${x0 + bw},${top + r} V${base} Z`;
  };

  return (
    <div className="viz-root" ref={rootRef}>
      <svg className="viz-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${seriesLabel} by month`}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="viz-grid" x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
            <text className="viz-tick" x={M.left - 8} y={y(t) + 4} textAnchor="end">{Math.round(t)}</text>
          </g>
        ))}
        {points.map((p, i) => {
          const cx = M.left + slot * i + slot / 2;
          return (
            <g key={i}>
              <path className={colorClass} d={barPath(cx, p.value)} />
              <text className="viz-value" x={cx} y={y(p.value) - 6} textAnchor="middle">{p.value}</text>
              <text className="viz-tick" x={cx} y={H - 8} textAnchor="middle">{p.label}</text>
              <rect
                className="viz-hit"
                x={cx - slot / 2}
                y={M.top}
                width={slot}
                height={ih}
                onMouseMove={(e) => show(e, { title: p.label, rows: [{ cls: swatch, name: seriesLabel, value: p.value }] })}
                onMouseLeave={hide}
              />
            </g>
          );
        })}
      </svg>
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
