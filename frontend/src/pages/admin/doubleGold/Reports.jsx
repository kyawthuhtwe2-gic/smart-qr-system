import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChartColumn, ChartLine, ChartNoAxesCombined, ChartPie, Download, FileSpreadsheet, FileText, FilterX, List } from 'lucide-react';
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
import { ChartTypeToggle, PieChart, TrendChart } from '../../../components/common/ReportCharts';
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
  ['expenses', 'Expenses'],
];

const NO_EXPORT = ['dashboard'];
const SEARCH_HINTS = {
  sales: 'Search sale no. or customer',
  refunds: 'Search refund, sale or reason',
  stock: 'Search item name',
  purchases: 'Search supplier or reference',
  expenses: 'Search category or notes',
};
const EXPENSE_SUMMARY_LABELS = {
  expense_count: 'Entries',
  total_debit: 'Total debit',
  total_credit: 'Total credit',
  net_expense: 'Net expense',
};
const COUNT_KEYS =['total_items', 'units_in_stock', 'out_of_stock_items', 'low_stock_items', 'purchase_count', 'units_purchased', 'expense_count'];
const STOCK_SUMMARY_LABELS = {
  total_items: 'Total items',
  units_in_stock: 'Units in stock',
  out_of_stock_items: 'Out of stock items',
  low_stock_items: 'Low stock items',
};

/**
 * What each report plots in its Bar / Line view. `paged` reports only chart the rows on the
 * current page; `newestFirst` rows are reversed so time runs left to right.
 */
const CHARTS = {
  dashboard: { labelOf: (r) => r.period, valueKey: 'gross_sales', title: 'Sales revenue by day', date: true },
  cash: { labelOf: (r) => r.period, valueKey: 'cash_applied', title: 'Cash collected by day', date: true },
  daily: { labelOf: (r) => r.period, valueKey: 'net_revenue', title: 'Net revenue by day', date: true },
  monthly: { labelOf: (r) => r.period, valueKey: 'net_revenue', title: 'Net revenue by month', date: true },
  profit: { labelOf: (r) => r.period, valueKey: 'profit', title: 'Profit by day', date: true },
  products: { labelOf: (r) => r.product_name, valueKey: 'gross_item_sales', title: 'Product revenue', paged: true, item: true },
  categories: { labelOf: (r) => r.category_name || r.category_name_snapshot || 'Uncategorized', valueKey: 'gross_item_sales', title: 'Category revenue', paged: true, item: true },
  sales: { labelOf: (r) => `#${r.id}`, valueKey: 'grand_total', title: 'Sale totals', paged: true, newestFirst: true },
  refunds: { labelOf: (r) => `#${r.id}`, valueKey: 'amount', title: 'Refund amounts', paged: true, newestFirst: true },
  stock: { labelOf: (r) => r.item_name, valueKey: 'stock_quantity', title: 'Units in stock', kind: 'count', paged: true },
  purchases: { labelOf: (r) => r.purchased_on, valueKey: 'total_cost', title: 'Purchase cost', paged: true, newestFirst: true, date: true },
  expenses: { labelOf: (r) => r.expense_date, valueKey: 'debit', title: 'Debit by entry', paged: true, newestFirst: true, date: true },
};

const VIEW_TABS = {
  bar: ['Bar', ChartColumn],
  line: ['Line', ChartLine],
  pie: ['Pie', ChartPie],
  list: ['List', List],
};

// Time-based reports open on a chart; record lists open on the table.
const LIST_FIRST = ['sales', 'refunds', 'stock', 'purchases', 'expenses'];
const defaultView = (report) => (LIST_FIRST.includes(report) ? 'list' : 'bar');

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
    ['id', 'Entry #'],
    ['expense_date', 'Date'],
    ['category', 'Category'],
    ['debit', 'Debit'],
    ['credit', 'Credit'],
    ['notes', 'Notes'],
  ],
  profit: [
    ['period', 'Date'],
    ['revenue', 'Net sales'],
    ['cogs', 'Cost of goods sold'],
    ['expenses', 'Expenses'],
    ['profit', 'Profit'],
  ],
};

const PROFIT_CARDS = [
  ['revenue', 'Net sales', 'money'],
  ['cogs', 'Cost of goods sold', 'money'],
  ['expenses', 'Expenses', 'money'],
  ['profit', 'Profit', 'money'],
];

const toneOf = (value) => (Number(value) < 0 ? 'text-danger' : '');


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
  // The chosen view belongs to one report; switching report falls back to that report's default.
  const [viewChoice, setViewChoice] = useState({ report: '', view: '' });
  const view = viewChoice.report === report ? viewChoice.view : defaultView(report);
  const setView = (next) => setViewChoice({ report, view: next });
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
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await getReport(report, filters, signal);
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

  const chartConfig = CHARTS[report];
  const chartKind = chartConfig?.kind || 'money';
  const chartSource = chartConfig ? (chartConfig.newestFirst ? [...rows].reverse() : rows) : [];
  const chartPoints = chartSource.map((item) => {
    const raw = String(chartConfig.labelOf(item) ?? '');
    const [, month, day] = raw.split('-');
    return {
      label: chartConfig.date && month && day ? `${month}/${day}` : raw,
      fullLabel: raw,
      value: Number(item[chartConfig.valueKey] || 0),
    };
  });
  const chartTotal = chartPoints.reduce((total, { value }) => total + value, 0);
  const chartPeak = chartPoints.reduce((peak, point) => (point.value > peak.value ? point : peak), { value: 0, fullLabel: '' });
  const hasChart = chartPoints.length > 0;
  const viewOptions = chartConfig?.item ? ['bar', 'line', 'pie', 'list'] : ['bar', 'line', 'list'];
  const itemComparisons = chartConfig?.item
    ? rows.map((item) => ({
      ...item,
      chartLabel: chartConfig.labelOf(item),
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

          {trend.length > 0 && ['dashboard', 'cash', 'daily', 'monthly'].includes(report) && (
            <section className="card reports-chart" aria-label={report === 'cash' ? 'Cash trend' : 'Sales trend'}>
              <header className="reports-chart-header">
                <div className="reports-chart-title">
                  <span className="reports-chart-icon" aria-hidden="true"><ChartNoAxesCombined size={18} /></span>
                  <div>
                    <h2>{report === 'cash' ? 'Cash collected by day' : report === 'monthly' ? 'Net revenue by month' : report === 'daily' ? 'Net revenue by day' : 'Sales revenue by day'}</h2>
                    <p>Performance for the selected date range</p>
                  </div>
                </div>
                <div className="reports-chart-highlights">
                  <div><span>Period total</span><strong>{formatted(trendTotal, 'money')}</strong></div>
                  <div><span>{report === 'monthly' ? 'Best month' : 'Best day'}</span><strong>{trendPeak.period || '—'}{trendPeak.period && ` · ${formatted(trendPeak.amount, 'money')}`}</strong></div>
                </div>
                <div className="rc-chart-tools"><ChartTypeToggle value={trendMode} onChange={setTrendMode} options={[['bar', 'Bar'], ['line', 'Line']]} /></div>
              </header>
              <TrendChart
                mode={trendMode}
                ariaLabel="Report values by date"
                format={(v) => formatted(v, 'money')}
                data={trendValues.map((item) => {
                  const [, month, day] = String(item.period).split('-');
                  return { label: month && day ? `${month}/${day}` : item.period, fullLabel: item.period, value: item.amount };
                })}
              />
            </section>
          )}

          {report === 'profit' && rows.length > 0 && (
            <section className="card reports-chart" aria-label="Profit chart">
              <header className="reports-chart-header">
                <div className="reports-chart-title">
                  <span className="reports-chart-icon" aria-hidden="true"><ChartNoAxesCombined size={18} /></span>
                  <div>
                    <h2>Profit by day</h2>
                    <p>Net sales minus cost of goods sold and expenses</p>
                  </div>
                </div>
                <div className="reports-chart-highlights">
                  <div><span>Total profit</span><strong className={toneOf(summary?.profit)}>{formatted(summary?.profit, 'money')}</strong></div>
                </div>
                <div className="rc-chart-tools"><ChartTypeToggle value={trendMode} onChange={setTrendMode} options={[['bar', 'Bar'], ['line', 'Line']]} /></div>
              </header>
              <TrendChart
                mode={trendMode}
                ariaLabel="Profit by day"
                format={(v) => formatted(v, 'money')}
                data={rows.map((item) => {
                  const [, month, day] = String(item.period).split('-');
                  return { label: month && day ? `${month}/${day}` : item.period, fullLabel: item.period, value: Number(item.profit || 0) };
                })}
              />
            </section>
          )}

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
                <div className="rc-chart-tools"><ChartTypeToggle value={itemMode} onChange={setItemMode} options={[['list', 'Bars'], ['pie', 'Pie']]} /></div>
                <div className="reports-chart-highlights">
                  <div><span>Best performer</span><strong>{bestItemComparison.chartLabel || '—'}</strong></div>
                  <div><span>Revenue</span><strong>{formatted(bestItemComparison.chartValue, 'money')}</strong></div>
                </div>
              </header>
              {itemMode === 'pie' && (
                <PieChart
                  centerLabel="Revenue"
                  format={(v) => formatted(v, 'money')}
                  slices={itemComparisons.map((item) => ({ label: item.chartLabel, value: item.chartValue }))}
                />
              )}
              <div className="reports-item-comparisons" role="list" hidden={itemMode === 'pie'}>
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

          {summary && !(report === 'dashboard' && Object.values(summary).every((value) => !Number(value))) && (
            <section className="reports-summary" aria-label="Report summary">
              {(report === 'dashboard' ? DASHBOARD_CARDS : report === 'profit' ? PROFIT_CARDS : Object.entries(summary).map(([key]) => [
                key,
                report === 'stock' ? STOCK_SUMMARY_LABELS[key] : report === 'expenses' ? EXPENSE_SUMMARY_LABELS[key] : key.replaceAll('_', ' '),
                (key.includes('sales') && key !== 'sales_revenue') || key.endsWith('_invoices') || COUNT_KEYS.includes(key) ? 'count' : 'money',
              ]))
                .map(([key, label, kind]) => (
                  <article className="card reports-stat" key={key}>
                    <span>{label}</span>
                    <strong className={key === 'profit' && report === 'profit' ? toneOf(summary[key]) : undefined}>{formatted(summary[key], kind)}</strong>
                  </article>
                ))}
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

          {/* Overview shows its own empty state below, so skip the table card when it has no rows. */}
          {!(report === 'dashboard' && rows.length === 0) && (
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
                              : report === 'stock' && key === 'status' ? ({ in_stock: 'In stock', low_stock: 'Low stock', out_of_stock: 'Out of stock' }[row.status] || row.status)
                                : key === 'revenue_contribution_percent' ? `${formatted(row[key])}%` : ['subtotal', 'discount_amount', 'tax_amount', 'grand_total', 'cash_applied', 'cash_tendered', 'change_returned', 'refund_amount', 'gross_sales', 'total_discounts', 'tax_collected', 'refunds', 'net_revenue', 'net_cash_retained', 'gross_item_sales', 'average_selling_price', 'payment_amount', 'amount', 'total_cost', 'revenue', 'cogs', 'purchases', 'expenses', 'profit', 'debit', 'credit'].includes(key)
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
          )}
          <Pagination meta={meta} onPage={setPage} />
        </>
      )}
      {report === 'dashboard' && !loading && !error && rows.length === 0 && (
        <section className="card reports-table-card">
          <EmptyState icon={Download} title="No transactions in this period">Choose a wider date range to see sales activity.</EmptyState>
        </section>
      )}
    </div>
  );
}
