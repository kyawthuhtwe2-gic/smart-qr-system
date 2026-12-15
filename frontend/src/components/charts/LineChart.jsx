import useTooltip from './useTooltip';
import './charts.css';

const W = 520;
const H = 260;
const M = { top: 16, right: 16, bottom: 28, left: 32 };

const niceMax = (v) => Math.max(4, Math.ceil(v / 4) * 4);

/** Single-series line with a crosshair + tooltip. points: [{ label, value }] */
export default function LineChart({ points, seriesLabel }) {
  const { rootRef, tip, show, hide } = useTooltip();
  const max = niceMax(Math.max(...points.map((p) => p.value), 0));
  const iw = W - M.left - M.right;
  const ih = H - M.top - M.bottom;
  const x = (i) => M.left + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v) => M.top + ih - (v / max) * ih;
  const ticks = [0, 1, 2, 3, 4].map((t) => (max / 4) * t);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ');
  const step = iw / Math.max(points.length - 1, 1);
  const hover = tip?.content.index;

  return (
    <div className="viz-root" ref={rootRef}>
      <svg className="viz-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${seriesLabel} by month`}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="viz-grid" x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
            <text className="viz-tick" x={M.left - 8} y={y(t) + 4} textAnchor="end">{Math.round(t)}</text>
          </g>
        ))}
        {points.map((p, i) => (
          <text key={p.label + i} className="viz-tick" x={x(i)} y={H - 8} textAnchor="middle">{p.label}</text>
        ))}
        {hover != null && <line className="viz-crosshair" x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + ih} />}
        <path className="viz-line" d={path} />
        {points.map((p, i) => (
          <g key={i}>
            <circle className="viz-dot" cx={x(i)} cy={y(p.value)} r={4} />
            <text className="viz-value" x={x(i)} y={y(p.value) - 10} textAnchor="middle">{p.value}</text>
          </g>
        ))}
        {points.map((p, i) => (
          <rect
            key={`hit-${i}`}
            className="viz-hit"
            x={x(i) - step / 2}
            y={M.top}
            width={Math.max(step, 24)}
            height={ih}
            onMouseMove={(e) => show(e, { index: i, title: p.label, rows: [{ cls: 'viz-s1', name: seriesLabel, value: p.value }] })}
            onMouseLeave={hide}
          />
        ))}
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
