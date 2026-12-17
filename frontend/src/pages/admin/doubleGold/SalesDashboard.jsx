import { useCallback, useEffect, useState } from 'react';
import { Boxes, ChartNoAxesCombined, LayoutDashboard, Tags, Wallet } from 'lucide-react';
import { getReport } from '../../../api/reports';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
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

/** A group of charts behind a tab header, styled like the dashboard's main tabs. Falsy tabs are skipped. */
function TabbedCharts({ name, tabs, active, onChange }) {
  const available = tabs.filter(Boolean);
  if (available.length === 0) return null;
  const current = available.find((t) => t.id === active) || available[0];

  return (
    <div className="mb-3">
      <ul className="nav settings-tabs settings-page-tabs mb-3" role="tablist">
        {available.map(({ id, label, icon: Icon }) => (
          <li key={id} className="nav-item">
            <button
              type="button"
              role="tab"
              id={`tab-${name}-${id}`}
              aria-selected={current.id === id}
              aria-controls={`panel-${name}`}
              className={`nav-link btn-ic d-flex ${current.id === id ? 'active' : ''}`}
              onClick={() => onChange(id)}
            >
              <Icon size={16} aria-hidden="true" />
              <span className="settings-tab-label">{label}</span>
            </button>
          </li>
        ))}
      </ul>
      <div id={`panel-${name}`} role="tabpanel" aria-labelledby={`tab-${name}-${current.id}`}>
        {current.content}
      </div>
    </div>
  );
}

/** Dashboard sales view: sales charts with current inventory alerts. */
export default function SalesDashboard() {
  const [period, setPeriod] = useState('last_7_days');
  const [shareTab, setShareTab] = useState('products');
  const [trendTab, setTrendTab] = useState('revenue');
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

  return (
    <div className="dg-page reports-page">
      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={() => load(new AbortController().signal)}>Retry</button>}>{error}</Alert>}
      {empty && <EmptyState title="No sales in this period">Choose a wider date range to see charts.</EmptyState>}

      <section className="card dash-card sd-overview-stats mb-3" aria-label="Key sales metrics">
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
        {loading && !data && !error && (
          <div className="dash-stats-wrap" aria-busy="true">
            <div className="dash-stats">
              {[0, 1].map((i) => (
                <div key={i} className="dash-stat"><span className="sidebar-skel sd-stat-skel" /></div>
              ))}
            </div>
          </div>
        )}
        {data && (
          <div className="dash-stats-wrap">
            <div className="dash-stats">
              <div className="dash-stat">
                <StatCard label="Net revenue" value={money(revenueTotal)} icon={Wallet} />
              </div>
              <div className="dash-stat">
                <StatCard label="Profit" value={money(profitTotal)} icon={ChartNoAxesCombined} tone={Number(profitTotal) < 0 ? 'danger' : 'success'} />
              </div>
            </div>
          </div>
        )}
      </section>

      {data && !empty && (
        <>
          <TabbedCharts
            name="share"
            active={shareTab}
            onChange={setShareTab}
            tabs={[
              productRows.length > 0 && {
                id: 'products',
                label: 'Top products',
                icon: Boxes,
                content: (
                  <ChartCard title="Top products" note="Share of item sales">
                    <PieChart centerLabel="Item sales" format={money} slices={productRows.map((r) => ({ label: r.product_name, value: Number(r.gross_item_sales || 0) }))} />
                  </ChartCard>
                ),
              },
              categoryRows.length > 0 && {
                id: 'categories',
                label: 'Sales by category',
                icon: Tags,
                content: (
                  <ChartCard title="Sales by category" note="Share of item sales">
                    <PieChart centerLabel="Item sales" format={money} slices={categoryRows.map((r) => ({ label: r.category_name || r.category_name_snapshot || 'Uncategorized', value: Number(r.gross_item_sales || 0) }))} />
                  </ChartCard>
                ),
              },
            ]}
          />

          <TabbedCharts
            name="trend"
            active={trendTab}
            onChange={setTrendTab}
            tabs={[
              trend.length > 0 && {
                id: 'revenue',
                label: 'Net revenue',
                icon: Wallet,
                content: (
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
                ),
              },
              profitRows.length > 0 && {
                id: 'profit',
                label: 'Profit',
                icon: ChartNoAxesCombined,
                content: (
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
                ),
              },
            ]}
          />
        </>
      )}

    </div>
  );
}
