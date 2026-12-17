import { useCallback, useEffect, useState } from 'react';
import { Boxes, ChartNoAxesCombined, ChevronRight, CircleX, LayoutDashboard, Package, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getReport } from '../../../api/reports';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import { LoadingBlock } from '../../../components/common/Spinner';
import Pagination from '../../../components/common/Pagination';
import StatCard from '../../../components/common/StatCard';
import { ChartTypeToggle, PieChart, TrendChart } from '../../../components/common/ReportCharts';
import useRolePath from '../../../hooks/useRolePath';
import { buildReportParams } from '../../../utils/reportFilters';
import '../../../styles/reports.css';

const PERIODS = [
  ['today', 'Today'],
  ['last_7_days', '7 days'],
  ['last_30_days', '30 days'],
  ['this_month', 'This month'],
];

const STOCK_PAGE_SIZE = 5;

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
  const rolePath = useRolePath();
  const [period, setPeriod] = useState('last_7_days');
  const [revenueMode, setRevenueMode] = useState('line');
  const [profitMode, setProfitMode] = useState('bar');
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [stockPage, setStockPage] = useState(1);
  const [stockState, setStockState] = useState({ loading: true, error: '', data: null, summary: null, meta: null });

  const load = useCallback(async (signal) => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    const params = buildReportParams({ period, page: 1 });
    try {
      const [overview, profit, products, categories] = await Promise.all([
        getReport('dashboard', params, signal),
        getReport('profit', params, signal),
        getReport('products', params, signal),
        getReport('categories', params, signal),
      ]);
      setState({ loading: false, error: '', data: { overview, profit, products, categories } });
    } catch (err) {
      if (!signal.aborted) setState({ loading: false, error: parseApiError(err).message, data: null });
    }
  }, [period]);

  const loadStock = useCallback(async (signal) => {
    setStockState((current) => ({ ...current, loading: true, error: '' }));
    try {
      const response = await getReport('stock', { page: stockPage, per_page: STOCK_PAGE_SIZE }, signal);
      if (!signal.aborted) {
        setStockState({
          loading: false,
          error: '',
          data: response.data,
          summary: response.summary,
          meta: response.meta,
        });
      }
    } catch (err) {
      if (!signal.aborted) {
        setStockState((current) => ({ ...current, loading: false, error: parseApiError(err).message }));
      }
    }
  }, [stockPage]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    const controller = new AbortController();
    loadStock(controller.signal);
    return () => controller.abort();
  }, [loadStock]);

  const { loading, error, data } = state;
  const trend = data?.overview?.data?.trend || data?.overview?.trend || [];
  const profitRows = Array.isArray(data?.profit?.data) ? data.profit.data : [];
  const productRows = Array.isArray(data?.products?.data) ? data.products.data : [];
  const categoryRows = Array.isArray(data?.categories?.data) ? data.categories.data : [];
  const stockRows = Array.isArray(stockState.data) ? stockState.data : [];
  const stockSummary = stockState.summary || {};
  const revenueTotal = trend.reduce((sum, d) => sum + Number(d.net_revenue || 0), 0);
  const profitTotal = data?.profit?.summary?.profit;
  const empty = !loading && !error && data && trend.length === 0 && productRows.length === 0;

  return (
    <div className="dg-page reports-page">
      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={() => load(new AbortController().signal)}>Retry</button>}>{error}</Alert>}
      {loading && !data && <LoadingBlock />}
      {empty && <EmptyState title="No sales in this period">Choose a wider date range to see charts.</EmptyState>}

      <section className="card dash-card sd-overview-stats mb-3" aria-label="Key sales and stock metrics">
        <div className="card-header dash-card-head sd-overview-head">
          <span className="dash-card-icon"><LayoutDashboard size={18} aria-hidden="true" /></span>
          <h2 className="dash-card-title">Sales report</h2>
          <div className="sd-range sd-range-inline" role="group" aria-label="Date range">
            <div className="sd-range-pills">
              {PERIODS.map(([id, label]) => (
                <button key={id} type="button" className={`sd-pill${period === id ? ' active' : ''}`} aria-pressed={period === id} onClick={() => setPeriod(id)}>{label}</button>
              ))}
            </div>
          </div>
        </div>
        {data && stockState.summary && (
          <div className="dash-stats-wrap">
            <div className="dash-stats">
              <div className="dash-stat">
                <StatCard label="Net revenue" value={money(revenueTotal)} icon={Wallet} />
              </div>
              <div className="dash-stat">
                <StatCard label="Profit" value={money(profitTotal)} icon={ChartNoAxesCombined} tone={Number(profitTotal) < 0 ? 'danger' : 'success'} />
              </div>
              <div className="dash-stat">
                <StatCard label="Out of stock" value={Number(stockSummary.out_of_stock_items || 0).toLocaleString()} icon={CircleX} tone="danger" />
              </div>
              <div className="dash-stat">
                <StatCard label="Low stock (5 or fewer)" value={Number(stockSummary.low_stock_items || 0).toLocaleString()} icon={Package} tone="warning" />
              </div>
            </div>
          </div>
        )}
      </section>

      {stockState.error && (
        <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={() => loadStock(new AbortController().signal)}>Retry</button>}>
          {stockState.error}
        </Alert>
      )}

      {stockState.data && (
        <>
          <section className="card dash-card mb-3" aria-labelledby="sales-dashboard-stock-title" aria-busy={stockState.loading}>
            <div className="card-header dash-card-head">
              <span className="dash-card-icon"><Boxes size={18} aria-hidden="true" /></span>
              <h2 id="sales-dashboard-stock-title" className="dash-card-title">Stock status</h2>
              <Link to={rolePath('/warehouse')} className="dash-view-all">
                View all
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </div>
            {stockRows.length > 0 ? (
              <div className="table-responsive">
                <table className="table app-table dash-table responsive-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th className="col-no">No</th>
                      <th>Item</th>
                      <th className="col-status">Status</th>
                      <th className="col-count text-end">Units remaining</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockRows.map((item, index) => {
                      const [label, badge] = item.status === 'out_of_stock'
                        ? ['Out of stock', 'app-badge-danger']
                        : item.status === 'low_stock'
                          ? ['Low stock', 'app-badge-warning']
                          : ['In stock', 'app-badge-success'];
                      return (
                        <tr key={item.id}>
                          <td data-label="No">{(stockPage - 1) * STOCK_PAGE_SIZE + index + 1}</td>
                          <td data-label="Item"><span className="dash-item-name">{item.item_name}</span></td>
                          <td data-label="Status"><span className={`app-badge ${badge}`}>{label}</span></td>
                          <td data-label="Units remaining" className="text-end fw-semibold">{Number(item.stock_quantity).toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-secondary small p-3 mb-0">No stock items found.</p>
            )}
          </section>
          {stockState.meta?.last_page > 1 && (
            <div className="mb-4">
              <Pagination meta={stockState.meta} onPage={setStockPage} />
            </div>
          )}
        </>
      )}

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

    </div>
  );
}
