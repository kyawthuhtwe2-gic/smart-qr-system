import { useState } from 'react';
import { ChartColumn, Table2 } from 'lucide-react';
import './charts.css';

/** Card shell for a chart: title, the chart, and a "Show data" table toggle (non-visual access). */
export default function ChartCard({ icon: Icon, title, subtitle, columns, rows, children }) {
  const [table, setTable] = useState(false);

  return (
    <div className="card dash-card h-100">
      <div className="card-header dash-card-head">
        {Icon && (
          <span className="dash-card-icon">
            <Icon size={18} aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="dash-card-title">{title}</h2>
          {subtitle && <div className="text-secondary small">{subtitle}</div>}
        </div>
        <div className="btn-group btn-group-sm ms-auto viz-view-toggle" role="group" aria-label="Chart view">
          <button type="button" className={`btn btn-ic ${!table ? 'btn-primary' : 'btn-outline-secondary'}`} aria-pressed={!table} aria-label="Chart view" title="Chart view" onClick={() => setTable(false)}>
            <ChartColumn size={16} aria-hidden="true" />
          </button>
          <button type="button" className={`btn btn-ic ${table ? 'btn-primary' : 'btn-outline-secondary'}`} aria-pressed={table} aria-label="Table view" title="Table view" onClick={() => setTable(true)}>
            <Table2 size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="card-body">
        {table ? (
          <div className="table-responsive">
            <table className="table table-sm viz-table mb-0">
              <thead>
                <tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>{r.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="viz-chart-body">{children}</div>
        )}
      </div>
    </div>
  );
}
