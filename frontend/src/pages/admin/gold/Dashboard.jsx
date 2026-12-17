import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import LogoImage from '../../../components/common/LogoImage';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { ChartNoAxesCombined, ChevronRight, LayoutDashboard, CircleX, Image as ImageIcon, ListChecks, Plus, QrCode, RefreshCw, ShoppingCart, Star, Store, Truck, Users, Wallet, Tags, Package, Zap } from 'lucide-react';
import { fetchDashboard } from '../../../api/dashboard';
import { getReport } from '../../../api/reports';
import { listCategories } from '../../../api/categories';
import { listItems } from '../../../api/items';
import { listTables } from '../../../api/tables';
import StatDialog from './StatDialog';
import { parseApiError } from '../../../api/client';
import { formatPrice } from '../../../utils/format';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import { LoadingBlock } from '../../../components/common/Spinner';
import Pagination from '../../../components/common/Pagination';
import PageHeader from '../../../components/common/PageHeader';
import ExpiryCountdown from '../../../components/common/ExpiryCountdown';
import useBranding from '../../../hooks/useBranding';
import StatCard from '../../../components/common/StatCard';
import StatusBadge from '../../../components/common/StatusBadge';
import useRolePath from '../../../hooks/useRolePath';

const formatUpdated = (value) =>
  new Date(value).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const QUICK_ACTIONS = [
  { to: '/warehouse/purchases?new=1', label: 'Add purchase', icon: Truck, tone: 'info', permissions: ['warehouse_insert'], doubleGoldOnly: true },
  { to: '/suppliers?new=1', label: 'Add supplier', icon: Store, tone: 'success', permissions: ['warehouse_insert'], doubleGoldOnly: true },
  { to: '/expenses?new=1', label: 'Add expense', icon: Wallet, tone: 'info', permissions: ['expenses_insert'], doubleGoldOnly: true },
  { to: '/settings?tab=employees&new=1', label: 'Add employee', icon: Users, tone: 'primary', permissions: ['employees_insert'], doubleGoldOnly: true },
  { to: '/goods?tab=items&new=1', label: 'Add item', icon: Plus, tone: 'primary', permissions: ['items_insert'] },
  { to: '/goods?tab=categories&new=1', label: 'Add category', icon: Tags, tone: 'info', permissions: ['categories_insert'] },
  { to: '/settings?tab=tables&new=1', label: 'Add QR code', icon: QrCode, tone: 'success', permissions: ['qr_codes_insert'] },
];

const itemRow = (i) => ({ name: i.name, sub: i.category?.name, on: i.is_available, labels: ['Available', 'Unavailable'] });
const tableRow = (t) => ({ name: t.table_number, on: t.is_active });

const STATS = {
  categories: { title: 'Categories', nameLabel: 'Category', icon: Tags, to: '/goods?tab=categories', fetch: (p) => listCategories({ ...p, sort_by: 'sort_order' }), row: (c) => ({ name: c.name, on: c.is_active }) },
  items: { title: 'Items', nameLabel: 'Item', nameWidth: '45%', hasDetail: true, detailLabel: 'Category', icon: Package, to: '/goods?tab=items', fetch: listItems, row: itemRow },
  unavailable: { title: 'Unavailable items', nameLabel: 'Item', nameWidth: '45%', hasDetail: true, detailLabel: 'Category', icon: CircleX, to: '/goods?tab=items', fetch: (p) => listItems({ ...p, is_available: 0 }), row: itemRow },
  featured: { title: 'Recommended items', nameLabel: 'Item', nameWidth: '45%', hasDetail: true, detailLabel: 'Category', icon: Star, to: '/goods?tab=items', fetch: (p) => listItems({ ...p, is_featured: 1 }), row: itemRow },
  tables: { title: 'QR Codes', nameLabel: 'QR Code', nameWidth: '22%', hasDetail: true, icon: QrCode, to: '/settings?tab=tables', fetch: listTables, row: tableRow },
  inactiveQrCodes: { title: 'Inactive QR codes', nameLabel: 'QR Code', nameWidth: '22%', icon: QrCode, to: '/settings?tab=tables', fetch: (p) => listTables({ ...p, is_active: 0 }), row: tableRow },
};

/** "quick" button that opens a popup list of shortcuts. Closes on outside click, Escape or choosing one. */
function QuickActionsMenu() {
  const { can, packageKey } = useOutletContext();
  const rolePath = useRolePath();
  const actions = QUICK_ACTIONS.filter((a) => can(a.permissions) && (!a.doubleGoldOnly || packageKey === 'double_gold'));
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (actions.length === 0) {
    return null;
  }

  return (
    <div className="dash-menu" ref={ref}>
      <button type="button" className="btn btn-primary btn-ic" aria-label="Quick" title="Quick" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Zap size={16} aria-hidden="true" />
        <span className="d-none d-sm-inline">Quick</span>
      </button>
      {open && (
        <div className="dash-menu-list" role="menu">
          {actions.map(({ to, label, icon: Icon, tone }) => (
            <Link key={to} to={rolePath(to)} role="menuitem" className="dash-action" onClick={() => setOpen(false)}>
              <span className={`dash-action-icon tone-${tone}`}>
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className="dash-action-label">{label}</span>
              <ChevronRight size={18} className="dash-action-chevron" aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

const PAGE_SIZE =Number.parseInt(import.meta.env.VITE_DASHBOARD_PAGE_SIZE, 10) || 6;

function ShopOverview() {
  const { packageKey } = useOutletContext();
  const rolePath = useRolePath();
  const isDoubleGold = packageKey === 'double_gold';
  const [page, setPage] = useState(1);
  const [openStat, setOpenStat] = useState(null);
  const closeStat = useCallback(() => setOpenStat(null), []);
  const [recentResult, setRecentResult] = useState(null);
  const [recentLoading, setRecentLoading] = useState(false);

  const [state, setState] = useState({ loading: true, error: '', data: null });

  const load = useCallback(async () => {
    setState({ loading: true, error: '', data: null });
    try {
      setState({ loading: false, error: '', data: await fetchDashboard() });
    } catch (err) {
      setState({ loading: false, error: parseApiError(err).message, data: null });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let active = true;
    setRecentLoading(true);
    listItems({ page, per_page: PAGE_SIZE, sort_by: 'updated_at', sort_dir: 'desc' })
      .then((r) => active && setRecentResult(r))
      .catch(() => active && setRecentResult(null))
      .finally(() => active && setRecentLoading(false));
    return () => {
      active = false;
    };
  }, [page, state.data]);

  if (state.loading) {
    return <LoadingBlock page />;
  }

  if (state.error) {
    return (
      <Alert
        action={
          <button type="button" className="btn btn-sm btn-outline-danger btn-ic" onClick={load}>
            <RefreshCw size={15} aria-hidden="true" />
            Retry
          </button>
        }
      >
        {state.error}
      </Alert>
    );
  }

  const { stats, shop } = state.data;
  const recent = recentResult?.data ?? [];

  return (
    <div className={`shop-admin-dashboard${isDoubleGold ? ' admin-dashboard-double-gold' : ''}`}>
      <div className="dash-top">
        <div className="dash-stats-wrap">
          <div className="card dash-card">
            <div className="card-header dash-card-head">
              <span className="dash-card-icon">
                <LayoutDashboard size={18} aria-hidden="true" />
              </span>
              <h2 className="dash-card-title">Overview</h2>
            </div>
            <div className="dash-stats">
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat({ ...STATS.categories, to: rolePath(STATS.categories.to) })} label="Categories" value={stats.total_categories} icon={Tags} />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat({ ...STATS.items, to: rolePath(STATS.items.to) })} label="Items" value={stats.total_items} icon={Package} />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat({ ...STATS.unavailable, to: rolePath(STATS.unavailable.to) })} label="Unavailable" value={stats.unavailable_items} icon={CircleX} tone="danger" />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat({ ...STATS.featured, to: rolePath(STATS.featured.to) })} label="Recommended" value={stats.featured_items} icon={Star} tone="warning" />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat({ ...STATS.tables, to: rolePath(STATS.tables.to) })} label="QR Codes" value={stats.total_tables} icon={QrCode} />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat({ ...STATS.inactiveQrCodes, to: rolePath(STATS.inactiveQrCodes.to) })} label="Inactive QR codes" value={stats.inactive_qr_codes} icon={QrCode} tone="danger" />
              </div>
            </div>
          </div>
        </div>

      </div>

      <div className="row g-3 g-xl-4 align-items-start dash-main">
        <div className="col-12">
          <div className="card dash-card">
            <div className="card-header dash-card-head">
              <span className="dash-card-icon">
                <ListChecks size={18} aria-hidden="true" />
              </span>
              <h2 className="dash-card-title">Recent item updates</h2>
              <Link to={rolePath('/goods?tab=items')} className="dash-view-all">
                View all
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </div>
            {!recentResult && recentLoading ? (
              <LoadingBlock />
            ) : recent.length === 0 ? (
              <EmptyState icon={Package} title="No items yet" action={<Link to={rolePath('/items?new=1')} className="btn btn-primary btn-ic"><Plus size={16} aria-hidden="true" />Add item</Link>}>
                Items you add will show up here.
              </EmptyState>
            ) : (
              <div className="table-responsive">
                <table className="table app-table dash-table responsive-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th className="col-no">No</th>
                      <th>Item</th>
                      <th className="dt-category">Category</th>
                      <th className="col-price text-end">Price</th>
                      <th className="col-status">Availability</th>
                      <th className="col-date">Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((item, index) => (
                      <tr key={item.id}>
                        <td data-label="No">{(page - 1) * PAGE_SIZE + index + 1}</td>
                        <td data-label="Item">
                          <div className="dash-item">
                            <LogoImage
                              src={item.image_url}
                              className="dash-thumb"
                              fallback={
                                <span className="dash-thumb dash-thumb-empty" aria-hidden="true">
                                  <ImageIcon size={16} />
                                </span>
                              }
                            />
                            <span className="dash-item-name" title={item.name}>
                              {item.name}
                              {item.is_featured && (
                                <span className="app-badge app-badge-warning ms-2">
                                  <Star size={13} aria-hidden="true" />
                                  Recommended
                                </span>
                              )}
                            </span>
                          </div>
                        </td>
                        <td data-label="Category">{item.category?.name}</td>
                        <td data-label="Price" className="text-end fw-semibold text-nowrap dash-price">
                          {formatPrice(item.price, shop.currency)}
                        </td>
                        <td data-label="Availability">
                          <StatusBadge on={item.is_available} labels={['Available', 'Unavailable']} />
                        </td>
                        <td data-label="Updated" className="dash-date text-secondary small">
                          {formatUpdated(item.updated_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {recentLoading && <div className="visually-hidden" role="status">Loading</div>}
          </div>
          <Pagination meta={recentResult?.meta} onPage={setPage} />
        </div>
      </div>

      {openStat && <StatDialog stat={openStat} onClose={closeStat} />}
    </div>
  );
}

const SalesReport = lazy(() => import('../doubleGold/SalesDashboard'));
const StockAlerts = lazy(() => import('../doubleGold/StockAlerts'));

const SALES_TABS = ['sales', 'out_of_stock', 'low_stock'];

/** Card-shaped placeholder shown while a lazy tab's code loads, so the layout does not jump. */
function TabCardSkeleton({ title }) {
  return (
    <div className="dg-page reports-page" aria-busy="true">
      <section className="card dash-card mb-3">
        <div className="card-header dash-card-head">
          <span className="dash-card-icon"><LayoutDashboard size={18} aria-hidden="true" /></span>
          <h2 className="dash-card-title">{title}</h2>
        </div>
        <div className="dash-stats-wrap">
          <div className="dash-stats">
            {[0, 1].map((i) => (
              <div key={i} className="dash-stat"><span className="sidebar-skel sd-stat-skel" /></div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function Dashboard() {
  const { packageKey, can, role } = useOutletContext();
  const branding = useBranding();
  const rolePath = useRolePath();
  const hasSales = packageKey === 'double_gold' && can(['reports']);
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab = hasSales && SALES_TABS.includes(requested) ? requested : 'overview';
  const [visited, setVisited] = useState({ [tab]: true });

  const [refreshKey, setRefreshKey] = useState(0);
  const [stockCounts, setStockCounts] = useState(null);

  // Tab badges: the stock report summary carries both counts, so one tiny request covers them.
  useEffect(() => {
    if (!hasSales) return undefined;
    const controller = new AbortController();
    getReport('stock', { per_page: 1 }, controller.signal)
      .then((r) => setStockCounts({ out_of_stock: Number(r.summary?.out_of_stock_items || 0), low_stock: Number(r.summary?.low_stock_items || 0) }))
      .catch((err) => {
        if (!controller.signal.aborted) console.warn('Stock tab counts failed to load', err);
      });
    return () => controller.abort();
  }, [hasSales, refreshKey]);

  const updateStockCount = useCallback((id, total) => setStockCounts((c) => ({ out_of_stock: 0, low_stock: 0, ...c, [id]: total })), []);

  const header = (
    <PageHeader
      title="Dashboard"
      subtitle={branding.name ? `Overview of ${branding.name}` : 'Overview of your shop'}
      className="shop-dashboard-header"
      actions={
        <div className="dashboard-actions d-flex flex-wrap gap-2">
          {packageKey === 'double_gold' && can(['sales_insert']) && (
            <Link to={rolePath('/sales')} className="btn btn-success btn-ic" aria-label="Sale" title="Sale">
              <ShoppingCart size={16} aria-hidden="true" />
              <span className="d-none d-sm-inline">New Sale</span>
            </Link>
          )}
          <QuickActionsMenu />
          <button type="button" className="btn btn-outline-secondary btn-ic" aria-label="Refresh" title="Refresh" onClick={() => setRefreshKey((k) => k + 1)}>
            <RefreshCw size={16} aria-hidden="true" />
            <span className="d-none d-sm-inline">Refresh</span>
          </button>
        </div>
      }
    />
  );

  const expiry = branding.loaded && role === 'admin' ? <div className="mb-3"><ExpiryCountdown expiresAt={branding.expiresAt} /></div> : null;

  if (!hasSales) {
    return <>{header}{expiry}<ShopOverview key={refreshKey} /></>;
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'sales', label: 'Sales report', icon: ChartNoAxesCombined },
    { id: 'out_of_stock', label: 'Out of stock', icon: CircleX },
    { id: 'low_stock', label: 'Low stock', icon: Package },
  ];

  return (
    <div>
      {header}
      {expiry}
      <ul className="nav settings-tabs settings-page-tabs mb-4" role="tablist">
        {tabs.map(({ id, label, icon: Icon }) => (
          <li key={id} className="nav-item">
            <button
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              className={`nav-link btn-ic d-flex ${tab === id ? 'active' : ''}`}
              onClick={() => {
                // Report filters live in the URL too, so start each tab clean.
                setSearchParams(id === 'overview' ? {} : { tab: id }, { replace: true });
                setVisited((v) => (v[id] ? v : { ...v, [id]: true }));
              }}
            >
              <Icon size={16} aria-hidden="true" />
              <span className="settings-tab-label">{label}</span>
              {stockCounts && id in stockCounts && stockCounts[id] > 0 && (
                <span className={`dash-tab-badge ${id === 'out_of_stock' ? 'dash-tab-badge-danger' : 'dash-tab-badge-warning'}`} aria-label={`${stockCounts[id]} items`}>{stockCounts[id].toLocaleString()}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {visited.overview && (
        <div id="panel-overview" role="tabpanel" aria-labelledby="tab-overview" hidden={tab !== 'overview'}>
          <ShopOverview key={refreshKey} />
        </div>
      )}
      {visited.sales && (
        <div id="panel-sales" role="tabpanel" aria-labelledby="tab-sales" hidden={tab !== 'sales'}>
          <Suspense fallback={<TabCardSkeleton title="Sales report" />}>
            <SalesReport key={refreshKey} />
          </Suspense>
        </div>
      )}
      {['out_of_stock', 'low_stock'].map((id) => visited[id] && (
        <div key={id} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={tab !== id}>
          <Suspense fallback={<TabCardSkeleton title={id === 'out_of_stock' ? 'Out of stock' : 'Low stock (5 or fewer)'} />}>
            <StockAlerts key={refreshKey} status={id} onTotal={updateStockCount} />
          </Suspense>
        </div>
      ))}
    </div>
  );
}
