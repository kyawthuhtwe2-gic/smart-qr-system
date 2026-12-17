import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, ChartNoAxesCombined } from 'lucide-react';
import { getReport } from '../../../api/reports';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import { LoadingBlock } from '../../../components/common/Spinner';
import { ChartTypeToggle, PieChart, TrendChart } from '../../../components/common/ReportCharts';
import { buildReportParams } from '../../../utils/reportFilters';
import '../../../styles/reports.css';

const PERIODS = [
  ['today', 'Today'],
  ['last_7_days', '7 days'],
  ['last_30_days', '30 days'],
  ['this_month', 'This month'],
  ['custom', 'Custom'],
];

const money = (v) => Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dayLabel = (period) => {
  const [, month, day] = String(period).split('-');
  return month && day ? `${month}/${day}` : period;
};

function ChartCard({ title, note, highlight, tools, children }) {
  return (
    <section className="card reports-chart" aria-label={title}>
      <header className="reports-chart-header">
        <div className="reports-chart-title">
          <span className="reports-chart-icon" aria-hidden="true"><ChartNoAxesCombined size={18} /></span>
          <div>
            <h2>{title}</h2>
            <p>{note}</p>
          </div>
        </div>
        {highlight && <div className="reports-chart-highlights"><div><span>{highlight[0]}</span><strong className={highlight[2]}>{highlight[1]}</strong></div></div>}
        {tools && <div className="rc-chart-tools">{tools}</div>}
      </header>
      {children}
    </section>
  );
}

/** Dashboard sales view: sales charts with current inventory alerts. */
export default function SalesDashboard() {
  const [period, setPeriod] = useState('last_7_days');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const customIncomplete = period === 'custom' && (!startDate || !endDate);
  const [revenueMode, setRevenueMode] = useState('line');
  const [profitMode, setProfitMode] = useState('bar');
  const [state, setState] = useState({ loading: true, error: '', data: null });

  const load = useCallback(async (signal) => {
    if (period === 'custom' && (!startDate || !endDate)) {
      return;
    }
    setState((s) => ({ ...s, loading: true, error: '' }));
    const params = buildReportParams({ period, startDate, endDate, page: 1 });
    try {
      const [overview, profit, products, categories, stock] = await Promise.all([
        getReport('dashboard', params, signal),
        getReport('profit', params, signal),
        getReport('products', params, signal),
        getReport('categories', params, signal),
        getReport('stock', { page: 1, per_page: 5 }, signal),
      ]);
      setState({ loading: false, error: '', data: { overview, profit, products, categories, stock } });
    } catch (err) {
      if (!signal.aborted) setState({ loading: false, error: parseApiError(err).message, data: null });
    }
  }, [period, startDate, endDate]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const { loading, error, data } = state;
  const trend = data?.overview?.data?.trend || data?.overview?.trend || [];
  const profitRows = Array.isArray(data?.profit?.data) ? data.profit.data : [];
  const productRows = Array.isArray(data?.products?.data) ? data.products.data : [];
  const categoryRows = Array.isArray(data?.categories?.data) ? data.categories.data : [];
  const stockRows = Array.isArray(data?.stock?.data) ? data.stock.data.filter((item) => item.status !== 'in_stock') : [];
  const stockSummary = data?.stock?.summary || {};
  const revenueTotal = trend.reduce((sum, d) => sum + Number(d.net_revenue || 0), 0);
  const profitTotal = data?.profit?.summary?.profit;
  const empty = !loading && !error && data && trend.length === 0 && productRows.length === 0;

  return (
    <div className="dg-page reports-page">
      <div className="sd-range card" role="group" aria-label="Date range">
        <span className="sd-range-icon" aria-hidden="true"><CalendarDays size={18} /></span>
        <div className="sd-range-pills">
          {PERIODS.map(([id, label]) => (
            <button key={id} type="button" className={`sd-pill${period === id ? ' active' : ''}`} aria-pressed={period === id} onClick={() => setPeriod(id)}>{label}</button>
          ))}
        </div>
        {period === 'custom' && (
          <div className="sd-range-dates">
            <input className="form-control form-control-sm" type="date" aria-label="From date" value={startDate} max={endDate || undefined} onChange={(e) => setStartDate(e.target.value)} />
            <span aria-hidden="true">to</span>
            <input className="form-control form-control-sm" type="date" aria-label="To date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        )}
      </div>
      {customIncomplete && <p className="form-text mt-0 mb-3">Select both dates to load the charts.</p>}

      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={() => load(new AbortController().signal)}>Retry</button>}>{error}</Alert>}
      {loading && !data && !customIncomplete && <LoadingBlock />}
      {empty && <EmptyState title="No sales in this period">Choose a wider date range to see charts.</EmptyState>}

      {data && !empty && (
        <>
          {trend.length > 0 && (
            <ChartCard
              title="Net revenue"
              note="Sales minus refunds, by day"
              highlight={['Total', money(revenueTotal)]}
              tools={<ChartTypeToggle value={revenueMode} onChange={setRevenueMode} options={[['line', 'Line'], ['bar', 'Bar']]} />}
            >
              <TrendChart
                mode={revenueMode}
                ariaLabel="Net revenue by day"
                format={money}
                data={trend.map((d) => ({ label: dayLabel(d.period), fullLabel: d.period, value: Number(d.net_revenue || 0) }))}
              />
            </ChartCard>
          )}

          {profitRows.length > 0 && (
            <ChartCard
              title="Profit"
              note="Net sales minus cost of goods sold and expenses, by day"
              highlight={['Total', money(profitTotal), Number(profitTotal) < 0 ? 'text-danger' : undefined]}
              tools={<ChartTypeToggle value={profitMode} onChange={setProfitMode} options={[['bar', 'Bar'], ['line', 'Line']]} />}
            >
              <TrendChart
                mode={profitMode}
                ariaLabel="Profit by day"
                format={money}
                data={profitRows.map((d) => ({ label: dayLabel(d.period), fullLabel: d.period, value: Number(d.profit || 0) }))}
              />
            </ChartCard>
          )}

          <div className="row g-3">
            {productRows.length > 0 && (
              <div className="col-12 col-xl-6">
                <ChartCard title="Top products" note="Share of item sales">
                  <PieChart centerLabel="Item sales" format={money} slices={productRows.map((r) => ({ label: r.product_name, value: Number(r.gross_item_sales || 0) }))} />
                </ChartCard>
              </div>
            )}
            {categoryRows.length > 0 && (
              <div className="col-12 col-xl-6">
                <ChartCard title="Sales by category" note="Share of item sales">
                  <PieChart centerLabel="Item sales" format={money} slices={categoryRows.map((r) => ({ label: r.category_name || r.category_name_snapshot || 'Uncategorized', value: Number(r.gross_item_sales || 0) }))} />
                </ChartCard>
              </div>
            )}
          </div>
        </>
      )}

      {data?.stock && (
        <section className="card reports-stock-alerts mb-3" aria-labelledby="sales-dashboard-stock-title">
          <div className="mb-3">
            <h2 id="sales-dashboard-stock-title" className="h6 mb-1">Stock status</h2>
            <p className="text-secondary small mb-0">Current stock levels, independent of the selected sales period.</p>
          </div>
          <div className="reports-summary">
            <article className="card reports-stat">
              <span>Out of stock</span>
              <strong className="text-danger">{Number(stockSummary.out_of_stock_items || 0).toLocaleString()}</strong>
            </article>
            <article className="card reports-stat">
              <span>Low stock (5 or fewer)</span>
              <strong className="text-warning-emphasis">{Number(stockSummary.low_stock_items || 0).toLocaleString()}</strong>
            </article>
          </div>
          {stockRows.length > 0 ? (
            <div className="table-responsive">
              <table className="table app-table responsive-table align-middle mb-0">
                <thead><tr><th>Item</th><th>Status</th><th>Units remaining</th></tr></thead>
                <tbody>
                  {stockRows.map((item) => (
                    <tr key={item.id}>
                      <td data-label="Item">{item.item_name}</td>
                      <td data-label="Status">
                        <span className={`app-badge ${item.status === 'out_of_stock' ? 'app-badge-danger' : 'app-badge-warning'}`}>
                          {item.status === 'out_of_stock' ? 'Out of stock' : 'Low stock'}
                        </span>
                      </td>
                      <td data-label="Units remaining">{Number(item.stock_quantity).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-secondary small mb-0">No low-stock or out-of-stock items.</p>
          )}
        </section>
      )}
    </div>
  );
}
