import { useCallback, useEffect, useState } from 'react';
import { Boxes, ChartNoAxesCombined, Tags, Wallet } from 'lucide-react';
import { getReport } from '../../../api/reports';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import Spinner from '../../../components/common/Spinner';
import StatCard from '../../../components/common/StatCard';
import { ChartTypeToggle, PieChart, TrendChart } from '../../../components/common/ReportCharts';
import { buildReportParams } from '../../../utils/reportFilters';
import '../../../styles/reports.css';

const PERIODS = [
  ['today', 'Today'],
  ['last_7_days', '7 days'],
  ['last_30_days', '30 days'],
  ['this_month', 'This month'],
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

/** Share of item sales, as ranked bars or a pie (same toggle as the Reports page). */
function ShareChart({ title, rows, mode, onMode, detailOf, labelOf }) {
  const items = rows.map((r) => ({ ...r, label: labelOf(r), value: Number(r.gross_item_sales || 0) }));
  const max = Math.max(1, ...items.map((i) => i.value));

  return (
    <ChartCard
      title={title}
      note="Share of item sales"
      tools={<ChartTypeToggle value={mode} onChange={onMode} options={[['list', 'Bars'], ['pie', 'Pie']]} />}
    >
      {mode === 'pie' ? (
        <PieChart centerLabel="Item sales" format={money} slices={items.map((i) => ({ label: i.label, value: i.value }))} />
      ) : (
        <div className="reports-item-comparisons" role="list">
          {items.map((item) => (
            <div className="reports-item-comparison" key={`${item.label}-${detailOf(item)}`} role="listitem" aria-label={`${item.label}, ${money(item.value)}, ${Number(item.quantity_sold || 0).toLocaleString()} units sold`}>
              <div className="reports-item-label">
                <strong title={item.label}>{item.label}</strong>
                <small>{detailOf(item)}</small>
              </div>
              <div className="reports-item-track" aria-hidden="true">
                <span style={{ width: `${item.value > 0 ? (item.value / max) * 100 : 0}%` }} />
              </div>
              <div className="reports-item-value">
                <strong>{money(item.value)}</strong>
                <small>{Number(item.quantity_sold || 0).toLocaleString()} sold</small>
              </div>
            </div>
          ))}
        </div>
      )}
    </ChartCard>
  );
}

/** Dashboard sales view: sales charts with current inventory alerts. */
export default function SalesDashboard() {
  const [period, setPeriod] = useState('last_7_days');
  const [shareTab, setShareTab] = useState('products');
  const [productMode, setProductMode] = useState('pie');
  const [categoryMode, setCategoryMode] = useState('pie');
  const [revenueMode, setRevenueMode] = useState('line');
  const [profitMode, setProfitMode] = useState('bar');
  const [state, setState] = useState({ loading: true, error: '', data: null });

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
  const revenueTotal = trend.reduce((sum, d) => sum + Number(d.net_revenue || 0), 0);
  const profitTotal = data?.profit?.summary?.profit;
  const empty = !loading && !error && data && trend.length === 0 && productRows.length === 0;

  const chartTabs = (data && !empty ? [
              productRows.length > 0 && {
                id: 'products',
                label: 'Top products',
                icon: Boxes,
                content: (
                  <ShareChart
                    title="Top products"
                    rows={productRows}
                    mode={productMode}
                    onMode={setProductMode}
                    labelOf={(r) => r.product_name}
                    detailOf={(r) => r.category_name || r.category_name_snapshot || 'Uncategorized'}
                  />
                ),
              },
              categoryRows.length > 0 && {
                id: 'categories',
                label: 'Sales by category',
                icon: Tags,
                content: (
                  <ShareChart
                    title="Sales by category"
                    rows={categoryRows}
                    mode={categoryMode}
                    onMode={setCategoryMode}
                    labelOf={(r) => r.category_name || r.category_name_snapshot || 'Uncategorized'}
                    detailOf={(r) => `${Number(r.products_sold || 0).toLocaleString()} products`}
                  />
                ),
              },
              (trend.length > 0 || profitRows.length > 0) && {
                id: 'revenue-profit',
                label: 'Net revenue & profit',
                icon: Wallet,
                content: (
                  <>
                    <div className="dash-stats-wrap sd-stat-tiles mb-3">
                      <div className="dash-stats">
                        <div className="dash-stat">
                          <StatCard label="Net revenue" value={money(revenueTotal)} icon={Wallet} />
                        </div>
                        <div className="dash-stat">
                          <StatCard label="Profit" value={money(profitTotal)} icon={ChartNoAxesCombined} tone={Number(profitTotal) < 0 ? 'danger' : 'success'} />
                        </div>
                      </div>
                    </div>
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
                  </>
                ),
              },
  ] : []).filter(Boolean);
  const chartCurrent = chartTabs.find((t) => t.id === shareTab) || chartTabs[0];

  return (
    <div className="dg-page reports-page">
      {loading && data && (
        <div className="sd-loading-backdrop" aria-live="polite" aria-busy="true">
          <div className="sd-loading-popup">
            <Spinner />
            <span>Updating report…</span>
          </div>
        </div>
      )}
      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={() => load(new AbortController().signal)}>Retry</button>}>{error}</Alert>}
      {loading && !data && <div className="mb-3"><Spinner label="Loading sales report" /></div>}

      <section className="card dash-card sd-overview-stats mb-3" aria-label="Key sales metrics">
        <div className="card-header dash-card-head sd-overview-head">
          <h2 className="dash-card-title visually-hidden">Sales report</h2>
          <ul className="nav settings-tabs settings-page-tabs sd-head-tabs" role="tablist" aria-label="Sales report">
            {chartTabs.map(({ id, label, icon: Icon }) => (
              <li key={id} className="nav-item">
                <button
                  type="button"
                  role="tab"
                  id={`tab-charts-${id}`}
                  aria-selected={chartCurrent?.id === id}
                  aria-controls="panel-charts"
                  className={`nav-link btn-ic d-flex ${chartCurrent?.id === id ? 'active' : ''}`}
                  onClick={() => setShareTab(id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span className="settings-tab-label">{label}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="sd-range sd-range-inline" role="group" aria-label="Date range">
            <div className="sd-range-pills">
              {PERIODS.map(([id, label]) => (
                <button key={id} type="button" className={`sd-pill${period === id ? ' active' : ''}`} aria-pressed={period === id} onClick={() => setPeriod(id)}>{label}</button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {empty && <EmptyState title="No sales in this period">Choose a wider date range to see charts.</EmptyState>}

      {chartCurrent && (
        <div id="panel-charts" role="tabpanel" aria-labelledby={`tab-charts-${chartCurrent.id}`} className="mb-3">
          {chartCurrent.content}
        </div>
      )}

    </div>
  );
}
