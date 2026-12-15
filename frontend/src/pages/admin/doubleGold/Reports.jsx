import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChartNoAxesCombined, Download, FileSpreadsheet, FileText, FilterX } from 'lucide-react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { downloadReport, getReport } from '../../../api/reports';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import PageHeader from '../../../components/common/PageHeader';
import FilterBar from '../../../components/common/FilterBar';
import Pagination from '../../../components/common/Pagination';
import { LoadingBlock } from '../../../components/common/Spinner';
import { buildReportParams } from '../../../utils/reportFilters';
import useRolePath from '../../../hooks/useRolePath';
import '../../../styles/reports.css';

// Ordered by how often a shop owner needs them: money first, then sales, then stock and costs.
const REPORT_OPTIONS = [
  ['dashboard', 'Overview'],
  ['profit', 'Profit'],
  ['sales', 'Sales list'],
  ['daily', 'Daily sales'],
  ['monthly', 'Monthly sales'],
  ['products', 'Best-selling products'],
  ['categories', 'Sales by category'],
  ['cash', 'Cash in hand'],
  ['refunds', 'Refunds'],
  ['stock', 'Stock levels'],
  ['purchases', 'Supplier purchases'],
];

const NO_EXPORT = ['dashboard'];
const SEARCH_HINTS = {
  sales: 'Search sale no. or customer',
  refunds: 'Search refund, sale or reason',
  stock: 'Search item name',
  purchases: 'Search supplier or reference',
  expenses: 'Search category',
};
const COUNT_KEYS = ['total_items', 'units_in_stock', 'out_of_stock_items', 'purchase_count', 'units_purchased', 'expense_count'];

const DEFAULT_PERIODS = {
  dashboard: 'today',
  daily: 'today',
  monthly: 'this_month',
};

const PERIOD_OPTIONS = [
  ['today', 'Today'],
  ['yesterday', 'Yesterday'],
  ['last_7_days', 'Last 7 days'],
  ['last_30_days', 'Last 30 days'],
  ['this_month', 'This month'],
  ['previous_month', 'Previous month'],
  ['custom', 'Custom range'],
];

const COLUMNS = {
  dashboard: [
    ['period', 'Date'],
    ['completed_sales', 'Completed sales'],
    ['gross_sales', 'Gross sales'],
    ['total_discounts', 'Discounts'],
    ['tax_collected', 'Tax collected'],
    ['refunds', 'Refunds'],
    ['net_revenue', 'Net revenue'],
    ['cash_applied', 'Cash applied'],
    ['net_cash_retained', 'Net cash retained'],
  ],
  sales: [
    ['id', 'Sale #'],
    ['payment_status', 'Payment status'],
    ['employee_name', 'Employee'],
    ['completed_at', 'Completed'],
    ['subtotal', 'Subtotal'],
    ['discount_amount', 'Discount'],
    ['tax_amount', 'Tax'],
    ['grand_total', 'Grand total'],
    ['cash_applied', 'Cash received'],
    ['cash_tendered', 'Cash tendered'],
    ['change_returned', 'Change'],
    ['refund_amount', 'Refunds'],
  ],
  daily: [
    ['period', 'Date'],
    ['completed_sales', 'Completed sales'],
    ['gross_sales', 'Gross sales'],
    ['total_discounts', 'Discounts'],
    ['tax_collected', 'Tax collected'],
    ['refunds', 'Refunds'],
    ['net_revenue', 'Net revenue'],
    ['cash_applied', 'Cash applied'],
    ['net_cash_retained', 'Net cash retained'],
  ],
  monthly: [
    ['period', 'Month'],
    ['completed_sales', 'Completed sales'],
    ['gross_sales', 'Gross sales'],
    ['total_discounts', 'Discounts'],
    ['tax_collected', 'Tax collected'],
    ['refunds', 'Refunds'],
    ['net_revenue', 'Net revenue'],
    ['cash_applied', 'Cash applied'],
    ['net_cash_retained', 'Net cash retained'],
  ],
  products: [
    ['product_name', 'Product'],
    ['category_name', 'Category'],
    ['quantity_sold', 'Quantity sold'],
    ['gross_item_sales', 'Gross item sales'],
    ['average_selling_price', 'Average price'],
    ['revenue_contribution_percent', 'Sales share (%)'],
  ],
  categories: [
    ['category_name', 'Category'],
    ['products_sold', 'Products sold'],
    ['quantity_sold', 'Quantity sold'],
    ['gross_item_sales', 'Gross item sales'],
    ['revenue_contribution_percent', 'Sales share (%)'],
  ],
  refunds: [
    ['id', 'Refund #'],
    ['sale_id', 'Sale #'],
    ['payment_id', 'Payment #'],
    ['payment_method', 'Method'],
    ['payment_amount', 'Original payment'],
    ['amount', 'Amount'],
    ['reason', 'Reason'],
    ['processed_by_name', 'Processed by'],
    ['refunded_at', 'Refunded at'],
    ['status', 'Status'],
  ],
  stock: [
    ['item_name', 'Item'],
    ['category_name', 'Category'],
    ['stock_quantity', 'In stock'],
    ['status', 'Status'],
  ],
  purchases: [
    ['id', 'Purchase #'],
    ['purchased_on', 'Date'],
    ['supplier_name', 'Supplier'],
    ['reference', 'Reference'],
    ['units', 'Units'],
    ['total_cost', 'Total cost'],
  ],
  expenses: [
    ['expense_date', 'Date'],
    ['type', 'Type'],
    ['category', 'Category'],
    ['amount', 'Amount'],
  ],
  profit: [
    ['period', 'Date'],
    ['revenue', 'Net sales'],
    ['cogs', 'Cost of goods sold'],
    ['credits', 'Other credits'],
    ['expenses', 'Debits'],
    ['profit', 'Profit'],
  ],
};

const PROFIT_CARDS = [
  ['revenue', 'Net sales', 'money'],
  ['cogs', 'Cost of goods sold', 'money'],
  ['credits', 'Other credits', 'money'],
  ['expenses', 'Debits', 'money'],
  ['profit', 'Profit', 'money'],
];

const toneOf = (value) => (Number(value) < 0 ? 'text-danger' : '');


const ENTRY_COLUMNS = [
  ['expense_date', 'Date'],
  ['type', 'Type'],
  ['category', 'Category'],
  ['amount', 'Amount'],
];

const DASHBOARD_CARDS = [
  ['completed_sales', 'Completed sales', 'count'],
  ['gross_sales', 'Gross sales', 'money'],
  ['total_discounts', 'Discounts', 'money'],
  ['tax_collected', 'Tax collected', 'money'],
  ['refunds', 'Refunds', 'money'],
  ['net_revenue', 'Net revenue', 'money'],
  ['cash_applied', 'Cash applied', 'money'],
  ['net_cash_retained', 'Net cash retained', 'money'],
  ['total_invoices', 'Invoices', 'count'],
  ['partially_paid_invoices', 'Part-paid invoices', 'count'],
];

function formatted(value, kind) {
  if (value === null || value === undefined || value === '') return '—';
  if (kind === 'money') return Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (kind === 'count') return Number(value).toLocaleString();
  if (kind === 'date') return new Date(value).toLocaleString();
  return value;
}

function reportRows(report, payload) {
  if (report === 'dashboard') return payload?.trend || [];
  if (report === 'cash') return payload?.trend || [];
  return Array.isArray(payload?.data) ? payload.data : [];
}

function reportColumns(report) {
  if (report === 'cash') {
    return [
      ['period', 'Date'],
      ['cash_applied', 'Cash applied'],
      ['cash_tendered', 'Cash tendered'],
      ['change_returned', 'Change returned'],
      ['cash_refunds', 'Cash refunds'],
      ['net_cash_retained', 'Net cash retained'],
    ];
  }
  return COLUMNS[report] || [];
}

function summaryFor(report, payload) {
  return payload?.summary || null;
}

function paramsForDownload(filters, report, format) {
  return { ...filters, report, format, per_page: 100 };
}

export default function Reports({ embedded = false }) {
  // Export permission is represented by the Update column for reports.
  const canExport = useOutletContext()?.can(['reports_update']);
  const rolePath = useRolePath();
  // Report, date range and custom dates live in the URL so a refresh keeps them.
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedReport = searchParams.get('report');
  const report = REPORT_OPTIONS.some(([id]) => id === requestedReport) ? requestedReport : 'dashboard';
  const requestedPeriod = searchParams.get('period');
  const period = PERIOD_OPTIONS.some(([id]) => id === requestedPeriod) ? requestedPeriod : (DEFAULT_PERIODS[report] || 'last_30_days');
  const startDate = searchParams.get('start') || '';
  const endDate = searchParams.get('end') || '';
  const updateParams = useCallback((changes) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(changes).forEach(([key, value]) => {
        if (value) {
          next.set(key, value);
        } else {
          next.delete(key);
        }
      });
      return next;
    }, { replace: true });
  }, [setSearchParams]);
  const setPeriod = (value) => updateParams({ period: value, ...(value === 'custom' ? {} : { start: '', end: '' }) });
  const setStartDate = (value) => updateParams({ start: value });
  const setEndDate = (value) => updateParams({ end: value });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [payload, setPayload] = useState(null);
  const [meta, setMeta] = useState(null);
  // Profit also lists the debit & credit entries behind the numbers.
  const [entries, setEntries] = useState({ rows: [], meta: null, summary: null });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState('');

  const filters = useMemo(() => buildReportParams({
    period, startDate, endDate, search, page,
  }), [period, startDate, endDate, search, page]);

  const load = useCallback(async (signal) => {
    if (period === 'custom' && (!startDate || !endDate)) {
      setLoading(false);
      setPayload(null);
      setMeta(null);
      setEntries({ rows: [], meta: null, summary: null });
      return;
    }

    setLoading(true);
    setError('');
    try {
      const [response, entryResponse] = await Promise.all([
        getReport(report, filters, signal),
        report === 'profit' ? getReport('expenses', filters, signal) : Promise.resolve(null),
      ]);
      setEntries(entryResponse
        ? { rows: entryResponse.data || [], meta: entryResponse.meta || null, summary: entryResponse.summary || null }
        : { rows: [], meta: null, summary: null });
      setPayload(Array.isArray(response.data)
        ? { data: response.data, summary: response.summary, filters: response.filters }
        : {
          ...response.data,
          summary: response.summary || response.data?.summary,
          filters: response.filters || response.data?.filters,
        });
      setMeta(response.meta || null);
    } catch (requestError) {
      if (!signal.aborted) setError(parseApiError(requestError).message);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [report, filters, period, startDate, endDate]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const rows = reportRows(report, payload);
  const columns = reportColumns(report);
  const summary = summaryFor(report, payload);

  const updateReport = (value) => {
    updateParams({ report: value === 'dashboard' ? '' : value, period: '', start: '', end: '' });
    setPage(1);
    setSearch('');
  };

  const handleExport = async (format) => {
    setExporting(format);
    setError('');
    try {
      const response = await downloadReport(paramsForDownload(filters, report, format));
      const contentDisposition = response.headers['content-disposition'] || '';
      const filename = /filename="?([^";]+)"?/i.exec(contentDisposition)?.[1] || `report.${format}`;
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setError(parseApiError(requestError).message);
    } finally {
      setExporting('');
    }
  };

  const trend = report === 'dashboard' || report === 'cash' ? payload?.trend || [] : [];
  const trendMetric = report === 'cash' ? 'cash_applied' : 'gross_sales';
  const trendValues = trend.map((item) => ({
    ...item,
    amount: Number(item[trendMetric] || 0),
  }));
  const maxTrend = Math.max(1, ...trendValues.map(({ amount }) => amount));
  const trendTotal = trendValues.reduce((total, { amount }) => total + amount, 0);
  const trendPeak = trendValues.reduce((peak, item) => item.amount > peak.amount ? item : peak, { amount: 0, period: '' });
  const itemComparisons = ['products', 'categories'].includes(report)
    ? rows.map((item) => ({
      ...item,
      chartLabel: report === 'products'
        ? item.product_name
        : item.category_name || item.category_name_snapshot || 'Uncategorized',
      chartValue: Number(item.gross_item_sales || 0),
    }))
    : [];
  const maxItemComparison = Math.max(1, ...itemComparisons.map(({ chartValue }) => chartValue));
  const bestItemComparison = itemComparisons.reduce(
    (best, item) => item.chartValue > best.chartValue ? item : best,
    { chartValue: 0, chartLabel: '' },
  );
  const filtersDisabled = period === 'custom' && (!startDate || !endDate);
  const reportFilters = [
    {
      key: 'report',
      label: 'Report',
      icon: ChartNoAxesCombined,
      type: 'select',
      clearable: false,
      options: REPORT_OPTIONS.map(([value, label]) => ({ value, label })),
    },
    {
      key: 'period',
      label: 'Date range',
      icon: CalendarDays,
      type: 'select',
      clearable: false,
      options: PERIOD_OPTIONS.map(([value, label]) => ({ value, label })),
    },
  ];

  if (['sales', 'refunds', 'stock', 'purchases', 'expenses'].includes(report)) {
    reportFilters.push({
      key: 'search',
      label: 'Search',
      type: 'text',
      pinned: true,
      placeholder: SEARCH_HINTS[report],
    });
  }
  const exportActions = canExport && !NO_EXPORT.includes(report) && (
    <>
      <button type="button" className="btn btn-outline-secondary btn-ic" aria-label="Export Excel" title="Export Excel" disabled={Boolean(exporting)} onClick={() => handleExport('xlsx')}>
        <FileSpreadsheet size={17} aria-hidden="true" /> <span className="d-none d-sm-inline">{exporting === 'xlsx' ? 'Preparing…' : 'Excel'}</span>
      </button>
      <button type="button" className="btn btn-primary btn-ic" aria-label="Export PDF" title="Export PDF" disabled={Boolean(exporting)} onClick={() => handleExport('pdf')}>
        <FileText size={17} aria-hidden="true" /> <span className="d-none d-sm-inline">{exporting === 'pdf' ? 'Preparing…' : 'PDF'}</span>
      </button>
    </>
  );

  return (
    <div className="dg-page reports-page">
      {embedded ? (
        exportActions && <div className="d-flex flex-wrap justify-content-end gap-2 mb-3">{exportActions}</div>
      ) : (
        <PageHeader
          title="Reports"
          subtitle="Profit, sales, cash, stock and costs for any date range. Export any report to Excel or PDF."
          actions={exportActions}
        />
      )}

      <section className="reports-filters" aria-label="Report filters">
        <FilterBar
          filters={reportFilters}
          values={{ report, period, search }}
          onChange={(key, value) => {
            if (key === 'report') {
              updateReport(value);
            } else if (key === 'period') {
              setPeriod(value);
              setPage(1);
            } else if (key === 'search') {
              setSearch(value);
              setPage(1);
            }
          }}
        >
          {period === 'custom' && (
            <div className="reports-custom-range">
              <label className="reports-filter">
                <span>From</span>
                <input className="form-control" type="date" value={startDate} max={endDate || undefined} onChange={(event) => { setStartDate(event.target.value); setPage(1); }} />
              </label>
              <label className="reports-filter">
                <span>To</span>
                <input className="form-control" type="date" value={endDate} min={startDate || undefined} onChange={(event) => { setEndDate(event.target.value); setPage(1); }} />
              </label>
            </div>
          )}
          <button
            type="button"
            className="btn btn-outline-danger btn-ic reports-clear"
            onClick={() => {
              updateParams({ period: '', start: '', end: '' });
              setSearch('');
              setPage(1);
            }}
          >
            <FilterX size={17} aria-hidden="true" />
            Clear
          </button>
        </FilterBar>
      </section>

      {period === 'custom' && (!startDate || !endDate) && <p className="form-text mt-2">Select both dates to load the custom report.</p>}
      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={() => load(new AbortController().signal)}>Retry</button>}>{error}</Alert>}

      {loading ? <LoadingBlock /> : filtersDisabled ? null : (
        <>
          {summary && (
            <section className="reports-summary" aria-label="Report summary">
              {(report === 'dashboard' ? DASHBOARD_CARDS : report === 'profit' ? PROFIT_CARDS : Object.entries(summary).map(([key]) => [key, key.replaceAll('_', ' '), (key.includes('sales') && key !== 'sales_revenue') || key.endsWith('_invoices') || COUNT_KEYS.includes(key) ? 'count' : 'money']))
                .map(([key, label, kind]) => (
                  <article className="card reports-stat" key={key}>
                    <span>{label}</span>
                    <strong className={key === 'profit' && report === 'profit' ? toneOf(summary[key]) : undefined}>{formatted(summary[key], kind)}</strong>
                  </article>
                ))}
            </section>
          )}

          {report === 'profit' && summary && (
            <div className="reports-note card">
              <span>
                Stock bought in this period: <strong>{formatted(summary.stock_bought, 'money')}</strong>. Stock is only counted as a cost once it is sold.
              </span>
              {Number(summary.unpriced_items) > 0 && (
                <span className="text-warning-emphasis">
                  {summary.unpriced_items} sold item(s) have no purchase cost yet, so profit is overstated. Record a purchase for them.
                </span>
              )}
            </div>
          )}

          {trend.length > 0 && (report === 'dashboard' || report === 'cash') && (
            <section className="card reports-chart" aria-label={report === 'cash' ? 'Cash trend' : 'Sales trend'}>
              <header className="reports-chart-header">
                <div className="reports-chart-title">
                  <span className="reports-chart-icon" aria-hidden="true"><ChartNoAxesCombined size={18} /></span>
                  <div>
                    <h2>{report === 'cash' ? 'Cash collected by day' : 'Sales revenue by day'}</h2>
                    <p>Daily performance for the selected date range</p>
                  </div>
                </div>
                <div className="reports-chart-highlights">
                  <div><span>Period total</span><strong>{formatted(trendTotal, 'money')}</strong></div>
                  <div><span>Best day</span><strong>{trendPeak.period || '—'}{trendPeak.period && ` · ${formatted(trendPeak.amount, 'money')}`}</strong></div>
                </div>
              </header>
              <div className="reports-chart-scroll">
                <div className="reports-bars" role="list" aria-label="Daily report values">
                  {trendValues.map((item) => {
                    const [, month, day] = String(item.period).split('-');
                    const dateLabel = month && day ? `${month}/${day}` : item.period;
                    return (
                      <div
                        className="reports-bar-item"
                        key={item.period}
                        role="listitem"
                        aria-label={`${item.period}: ${formatted(item.amount, 'money')}`}
                        title={`${item.period}: ${formatted(item.amount, 'money')}`}
                      >
                        <div className="reports-bar-track">
                          <span style={{ height: `${Math.max(3, (item.amount / maxTrend) * 100)}%` }} />
                        </div>
                        <small>{dateLabel}</small>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {report === 'profit' && rows.length > 0 && (() => {
            const values = rows.map((r) => Number(r.profit || 0));
            const maxGain = Math.max(0, ...values);
            const maxLoss = Math.max(0, ...values.map((v) => -v));
            const span = Math.max(1, maxGain + maxLoss);
            return (
              <section className="card reports-chart" aria-label="Profit chart">
                <header className="reports-chart-header">
                  <div className="reports-chart-title">
                    <span className="reports-chart-icon" aria-hidden="true"><ChartNoAxesCombined size={18} /></span>
                    <div>
                      <h2>Profit by day</h2>
                      <p>Net sales minus cost of goods sold and debits, plus other credits</p>
                    </div>
                  </div>
                  <div className="reports-chart-highlights">
                    <div><span>Total profit</span><strong className={toneOf(summary?.profit)}>{formatted(summary?.profit, 'money')}</strong></div>
                  </div>
                </header>
                <div className="reports-chart-scroll">
                  <div className="profit-bars" role="list" aria-label="Daily profit values">
                    {rows.map((item) => {
                      const value = Number(item.profit || 0);
                      const [, month, day] = String(item.period).split('-');
                      return (
                        <div className="profit-bar-item" key={item.period} role="listitem" aria-label={`${item.period}: ${formatted(value, 'money')}`} title={`${item.period}: ${formatted(value, 'money')}`}>
                          <div className="profit-bar-area" style={{ height: '190px' }}>
                            <div className="profit-bar-up" style={{ flex: `${maxGain} 1 0` }}>
                              {value > 0 && <span style={{ height: `${(value / Math.max(1, maxGain)) * 100}%` }} />}
                            </div>
                            <div className="profit-bar-down" style={{ flex: `${maxLoss} 1 0` }}>
                              {value < 0 && <span style={{ height: `${(-value / Math.max(1, maxLoss)) * 100}%` }} />}
                            </div>
                          </div>
                          <small>{month && day ? `${month}/${day}` : item.period}</small>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <p className="profit-bars-scale">Full scale: {formatted(span, 'money')}</p>
              </section>
            );
          })()}

          {itemComparisons.length > 0 && (
            <section className="card reports-item-chart" aria-label={`${report === 'products' ? 'Product' : 'Category'} revenue comparison`}>
              <header className="reports-item-chart-header">
                <div className="reports-chart-title">
                  <span className="reports-chart-icon" aria-hidden="true"><ChartNoAxesCombined size={18} /></span>
                  <div>
                    <h2>{report === 'products' ? 'Product comparison' : 'Category comparison'}</h2>
                    <p>Revenue comparison for items on this page</p>
                  </div>
                </div>
                <div className="reports-chart-highlights">
                  <div><span>Best performer</span><strong>{bestItemComparison.chartLabel || '—'}</strong></div>
                  <div><span>Revenue</span><strong>{formatted(bestItemComparison.chartValue, 'money')}</strong></div>
                </div>
              </header>
              <div className="reports-item-comparisons" role="list">
                {itemComparisons.map((item) => {
                  const detail = report === 'products'
                    ? item.category_name || item.category_name_snapshot || 'Uncategorized'
                    : `${formatted(item.products_sold, 'count')} products`;
                  return (
                    <div
                      className="reports-item-comparison"
                      key={`${item.chartLabel}-${detail}`}
                      role="listitem"
                      aria-label={`${item.chartLabel}, ${formatted(item.chartValue, 'money')}, ${formatted(item.quantity_sold, 'count')} units sold`}
                    >
                      <div className="reports-item-label">
                        <strong title={item.chartLabel}>{item.chartLabel}</strong>
                        <small>{detail}</small>
                      </div>
                      <div className="reports-item-track" aria-hidden="true">
                        <span style={{ width: `${item.chartValue > 0 ? (item.chartValue / maxItemComparison) * 100 : 0}%` }} />
                      </div>
                      <div className="reports-item-value">
                        <strong>{formatted(item.chartValue, 'money')}</strong>
                        <small>{formatted(item.quantity_sold, 'count')} sold</small>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {report === 'monthly' && payload?.comparison && (
            <section className="reports-summary" aria-label="Monthly comparison">
              {[
                ['current_revenue', `${payload.comparison.current_month} net revenue`, 'money'],
                ['previous_revenue', `${payload.comparison.previous_month} net revenue`, 'money'],
                ['revenue_change', 'Revenue change', 'money'],
                ['revenue_change_percent', 'Revenue change (%)', 'percent'],
                ['current_completed_sales', 'Completed sales this month', 'count'],
                ['previous_completed_sales', 'Completed sales previous month', 'count'],
              ].map(([key, label, kind]) => (
                <article className="card reports-stat" key={key}>
                  <span>{label}</span>
                  <strong>{kind === 'percent' && payload.comparison[key] !== null
                    ? `${formatted(payload.comparison[key])}%`
                    : formatted(payload.comparison[key], kind)}</strong>
                </article>
              ))}
            </section>
          )}

          {report === 'monthly' && payload?.best_selling_products?.length > 0 && (
            <section className="card reports-extra">
              <h2>Best-selling products</h2>
              <div className="table-responsive">
                <table className="table app-table align-middle mb-0">
                  <thead><tr><th>Product</th><th>Category</th><th>Quantity</th><th>Revenue</th></tr></thead>
                  <tbody>{payload.best_selling_products.map((item) => (
                    <tr key={`${item.product_name}-${item.category_name || ''}`}>
                      <td>{item.product_name}</td><td>{item.category_name || 'Uncategorized'}</td>
                      <td>{formatted(item.quantity_sold, 'count')}</td><td>{formatted(item.gross_item_sales, 'money')}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </section>
          )}

          {report === 'monthly' && payload?.category_performance?.length > 0 && (
            <section className="card reports-extra">
              <h2>Category performance</h2>
              <div className="table-responsive">
                <table className="table app-table align-middle mb-0">
                  <thead><tr><th>Category</th><th>Quantity</th><th>Revenue</th><th>Share</th></tr></thead>
                  <tbody>{payload.category_performance.map((item) => (
                    <tr key={item.category_name || 'uncategorized'}>
                      <td>{item.category_name || 'Uncategorized'}</td>
                      <td>{formatted(item.quantity_sold, 'count')}</td>
                      <td>{formatted(item.gross_item_sales, 'money')}</td>
                      <td>{formatted(item.revenue_contribution_percent)}%</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </section>
          )}

          {report === 'monthly' && payload?.refund_summary && (
            <section className="reports-summary" aria-label="Monthly refund summary">
              <article className="card reports-stat">
                <span>Refund count</span>
                <strong>{formatted(payload.refund_summary.refund_count, 'count')}</strong>
              </article>
              <article className="card reports-stat">
                <span>Refund amount</span>
                <strong>{formatted(payload.refund_summary.refund_amount, 'money')}</strong>
              </article>
            </section>
          )}

          {report === 'cash' && (
            <section className="card reports-cash-summary" aria-label="Cash totals">
              {Object.entries(summary || {}).map(([key, value]) => (
                <div key={key}><span>{key.replaceAll('_', ' ')}</span><strong>{formatted(value, 'money')}</strong></div>
              ))}
            </section>
          )}

          {report === 'products' || report === 'categories' ? (
            <div className="reports-note card">
              Total gross item sales: <strong>{formatted(summary?.gross_item_sales, 'money')}</strong>
              <span>Sales are attributed using the product and category names saved with each transaction.</span>
            </div>
          ) : null}

          <section className={`card reports-table-card${report === 'profit' ? ' mb-3' : ''}`}>
            {report === 'profit' && <h2 className="h6 px-3 pt-3 mb-2">Daily breakdown</h2>}
            {rows.length === 0 ? (
              <EmptyState title="No report data found">Try a different date range or search term.</EmptyState>
            ) : (
              <div className="table-responsive">
                <table className="table app-table responsive-table align-middle mb-0">
                  <thead><tr>{columns.map(([key, label]) => <th key={key} className={report === 'profit' && key !== 'period' ? 'text-end' : undefined}>{label}</th>)}</tr></thead>
                  <tbody>
                    {rows.map((row, rowIndex) => (
                      <tr key={row.id || row.period || row.product_name || row.category_name || rowIndex}>
                        {columns.map(([key]) => (
                          <td key={key} data-label={columns.find(([columnKey]) => columnKey === key)?.[1]} className={report === 'profit' && key !== 'period' ? `text-end${key === 'profit' ? ` fw-semibold ${toneOf(row[key])}` : ''}` : undefined}>
                            {key === 'id' && report === 'sales'
                              ? <Link to={rolePath(`/sales_history/${row.id}`)}>#{row.id}</Link>
                              : key === 'revenue_contribution_percent' ? `${formatted(row[key])}%` : ['subtotal', 'discount_amount', 'tax_amount', 'grand_total', 'cash_applied', 'cash_tendered', 'change_returned', 'refund_amount', 'gross_sales', 'total_discounts', 'tax_collected', 'refunds', 'net_revenue', 'net_cash_retained', 'gross_item_sales', 'average_selling_price', 'payment_amount', 'amount', 'total_cost', 'revenue', 'cogs', 'credits', 'purchases', 'expenses', 'profit'].includes(key)
                                ? formatted(row[key], 'money')
                                : key.endsWith('_at') ? formatted(row[key], 'date') : formatted(row[key])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  {report === 'profit' && summary && (
                    <tfoot>
                      <tr className="fw-semibold">
                        <td data-label="Date">Total</td>
                        {columns.slice(1).map(([key, label]) => (
                          <td key={key} data-label={label} className={`text-end ${key === 'profit' ? toneOf(summary[key]) : ''}`}>{formatted(summary[key], 'money')}</td>
                        ))}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </section>
          {report === 'profit' && (
            <section className="card reports-table-card" aria-label="Debit and credit entries">
              <h2 className="h6 px-3 pt-3 mb-0">Debit &amp; credit entries</h2>
              <p className="small text-secondary px-3 mb-2">
                Sales {formatted(entries.summary?.sales_revenue, 'money')} · Other credits {formatted(entries.summary?.other_credit, 'money')} · Debits {formatted(entries.summary?.total_debit, 'money')}
              </p>
              {entries.rows.length === 0 ? (
                <EmptyState title="No entries found">Try a different date range or search term.</EmptyState>
              ) : (
                <div className="table-responsive">
                  <table className="table app-table responsive-table align-middle mb-0">
                    <thead><tr>{ENTRY_COLUMNS.map(([key, label]) => <th key={key} className={key === 'amount' ? 'text-end' : undefined}>{label}</th>)}</tr></thead>
                    <tbody>
                      {entries.rows.map((row, rowIndex) => (
                        <tr key={`${row.id ?? 'sales'}-${row.expense_date}-${rowIndex}`}>
                          {ENTRY_COLUMNS.map(([key, label]) => (
                            <td key={key} data-label={label} className={key === 'amount' ? `text-end ${row.type === 'Credit' ? 'text-success' : 'text-danger'}` : undefined}>
                              {key === 'amount' ? `${row.type === 'Credit' ? '+' : '−'}${formatted(row.amount, 'money')}` : formatted(row[key])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          <Pagination meta={report === 'profit' ? entries.meta : meta} onPage={setPage} />
        </>
      )}
      {report === 'dashboard' && !loading && !error && rows.length === 0 && (
        <EmptyState icon={Download} title="No transactions in this period">Choose a wider date range to see sales activity.</EmptyState>
      )}
    </div>
  );
}
