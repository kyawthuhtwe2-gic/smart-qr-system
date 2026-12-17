import { useEffect, useRef, useState } from 'react';
import { ChartColumn, ChartLine, ChartPie, List } from 'lucide-react';

const HEIGHT = 230;
const MARGIN = { top: 12, right: 14, bottom: 26, left: 56 };
const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });

/** Width of an element, kept in sync while it resizes. */
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setWidth(Math.max(240, Math.floor(el.clientWidth)));
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

function niceStep(range, ticks) {
  const raw = range / ticks;
  const power = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / power;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * power;
}

function scaleFor(values) {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  if (high === low) return { min: 0, max: 1, ticks: [0, 1] };
  const step = niceStep(high - low, 4);
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  const ticks = [];
  for (let v = min; v <= max + step / 2; v += step) ticks.push(Number(v.toFixed(10)));
  return { min, max, ticks };
}

/** Segmented control that switches how the same data is drawn. */
export function ChartTypeToggle({ value, onChange, options, label = 'Chart type' }) {
  const icons = { line: ChartLine, bar: ChartColumn, pie: ChartPie, list: List };
  return (
    <div className="btn-group rc-toggle" role="group" aria-label={label}>
      {options.map(([key, text]) => {
        const Icon = icons[key];
        return (
          <button
            key={key}
            type="button"
            className={`btn btn-sm btn-ic ${value === key ? 'btn-primary' : 'btn-outline-secondary'}`}
            aria-pressed={value === key}
            aria-label={text}
            title={text}
            onClick={() => onChange(key)}
          >
            <Icon size={16} aria-hidden="true" />
            <span className="d-none d-sm-inline">{text}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Line or bar chart over a series. data: [{ label, fullLabel, value }].
 * Negative values hang below the zero line (drawn in the loss color).
 */
export function TrendChart({ data, mode = 'bar', format, ariaLabel }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const n = data.length;
  const innerW = width - MARGIN.left - MARGIN.right;
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const scale = scaleFor(data.map((d) => d.value));
  const y = (v) => MARGIN.top + innerH - ((v - scale.min) / (scale.max - scale.min)) * innerH;
  const band = innerW / Math.max(1, n);
  const x = (i) => MARGIN.left + (mode === 'bar' ? band * i + band / 2 : n === 1 ? innerW / 2 : (innerW * i) / (n - 1));
  const every = Math.max(1, Math.ceil((n * 54) / innerW));
  const zeroY = y(0);

  const move = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left - MARGIN.left;
    const index = mode === 'bar'
      ? Math.floor(px / band)
      : Math.round(n === 1 ? 0 : (px / innerW) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, index)));
  };

  const point = hover === null ? null : data[hover];
  const linePath = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');

  return (
    <div className="rc-wrap" ref={ref}>
      <svg
        className="rc-svg"
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={ariaLabel}
        onPointerMove={move}
        onPointerLeave={() => setHover(null)}
      >
        {scale.ticks.map((tick) => (
          <g key={tick}>
            <line className="rc-grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
            <text className="rc-axis" x={MARGIN.left - 8} y={y(tick)} textAnchor="end" dominantBaseline="middle">{compact.format(tick)}</text>
          </g>
        ))}
        {scale.min < 0 && <line className="rc-zero" x1={MARGIN.left} x2={width - MARGIN.right} y1={zeroY} y2={zeroY} />}

        {mode === 'bar' && data.map((d, i) => {
          const barW = Math.min(28, band * 0.62);
          const top = Math.min(y(d.value), zeroY);
          const h = Math.max(2, Math.abs(y(d.value) - zeroY));
          return (
            <rect
              key={d.label + i}
              className={`rc-bar${d.value < 0 ? ' is-loss' : ''}${hover === i ? ' is-hover' : ''}`}
              x={x(i) - barW / 2}
              y={top}
              width={barW}
              height={h}
              rx="4"
            />
          );
        })}

        {mode === 'line' && (
          <>
            <path className="rc-line" d={linePath} />
            {point && (
              <>
                <line className="rc-cross" x1={x(hover)} x2={x(hover)} y1={MARGIN.top} y2={HEIGHT - MARGIN.bottom} />
                <circle className="rc-dot" cx={x(hover)} cy={y(point.value)} r="5" />
              </>
            )}
            {n === 1 && <circle className="rc-dot" cx={x(0)} cy={y(data[0].value)} r="5" />}
          </>
        )}

        {data.map((d, i) => (i % every === 0 ? (
          <text key={d.label + i} className="rc-axis" x={x(i)} y={HEIGHT - 8} textAnchor="middle">{d.label}</text>
        ) : null))}

        <rect x={MARGIN.left} y={MARGIN.top} width={innerW} height={innerH} fill="transparent" />
      </svg>
      {point && (
        <div className="rc-tip" style={{ left: Math.min(Math.max(x(hover), 70), width - 70), top: Math.max(0, y(point.value) - 8) }} role="status">
          <span>{point.fullLabel || point.label}</span>
          <strong className={point.value < 0 ? 'text-danger' : undefined}>{format(point.value)}</strong>
        </div>
      )}
    </div>
  );
}

const PIE_SLOTS = 7;

/** Donut over parts of a whole. slices: [{ label, value, detail }]. The tail folds into "Other". */
export function PieChart({ slices, format, centerLabel = 'Total' }) {
  const [hover, setHover] = useState(null);
  const sorted = slices.filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
  const head = sorted.slice(0, PIE_SLOTS);
  const tail = sorted.slice(PIE_SLOTS);
  const parts = tail.length
    ? [...head, { label: 'Other', value: tail.reduce((sum, s) => sum + s.value, 0), detail: `${tail.length} more`, other: true }]
    : head;
  const total = parts.reduce((sum, s) => sum + s.value, 0);
  if (total <= 0) return null;

  const size = 220;
  const radius = 100;
  const inner = 62;
  const cx = size / 2;
  const cy = size / 2;
  let angle = -Math.PI / 2;
  const arcs = parts.map((part, index) => {
    const sweep = (part.value / total) * Math.PI * 2;
    const start = angle;
    angle += sweep;
    const end = angle - (parts.length > 1 ? 0 : 0.0001);
    const large = sweep > Math.PI ? 1 : 0;
    const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
    const d = `M${p(radius, start)} A${radius},${radius} 0 ${large} 1 ${p(radius, end)} L${p(inner, end)} A${inner},${inner} 0 ${large} 0 ${p(inner, start)} Z`;
    return { ...part, d, index, percent: (part.value / total) * 100 };
  });
  const active = hover === null ? null : arcs[hover];

  return (
    <div className="rc-pie">
      <div className="rc-pie-figure">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Share of revenue">
          {arcs.map((arc) => (
            <path
              key={arc.label}
              d={arc.d}
              className={`rc-slice rc-s${arc.other ? 'o' : arc.index + 1}${hover === arc.index ? ' is-hover' : ''}`}
              onPointerEnter={() => setHover(arc.index)}
              onPointerLeave={() => setHover(null)}
            />
          ))}
          <text className="rc-pie-center" x={cx} y={cy - 6} textAnchor="middle">{active ? `${active.percent.toFixed(1)}%` : format(total)}</text>
          <text className="rc-axis" x={cx} y={cy + 14} textAnchor="middle">{active ? active.label.slice(0, 18) : centerLabel}</text>
        </svg>
      </div>
      <ul className="rc-legend" aria-label="Share by name">
        {arcs.map((arc) => (
          <li
            key={arc.label}
            className={hover === arc.index ? 'is-hover' : undefined}
            onPointerEnter={() => setHover(arc.index)}
            onPointerLeave={() => setHover(null)}
          >
            <span className={`rc-swatch rc-s${arc.other ? 'o' : arc.index + 1}`} aria-hidden="true" />
            <span className="rc-legend-name" title={arc.label}>{arc.label}</span>
            <span className="rc-legend-value">{format(arc.value)}</span>
            <span className="rc-legend-pct">{arc.percent.toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
