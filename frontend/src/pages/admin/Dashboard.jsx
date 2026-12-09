import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ChevronRight, LayoutDashboard, CheckCircle2, CircleX, Image as ImageIcon, ListChecks, Plus, QrCode, RefreshCw, Star, StarOff, Tags, Package, Zap } from 'lucide-react';
import { fetchDashboard } from '../../api/dashboard';
import { listCategories } from '../../api/categories';
import { listItems } from '../../api/items';
import { listTables } from '../../api/tables';
import StatDialog from './StatDialog';
import { parseApiError } from '../../api/client';
import { formatPrice } from '../../utils/format';
import Alert from '../../components/common/Alert';
import EmptyState from '../../components/common/EmptyState';
import { LoadingBlock } from '../../components/common/Spinner';
import Pagination from '../../components/common/Pagination';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';

const formatUpdated = (value) =>
  new Date(value).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const QUICK_ACTIONS = [
  { to: '/admin/items?new=1', label: 'Add item', icon: Plus, tone: 'primary' },
  { to: '/admin/categories?new=1', label: 'Add category', icon: Tags, tone: 'info' },
  { to: '/admin/tables?new=1', label: 'Add QR code', icon: QrCode, tone: 'success' },
];

const itemRow = (i) => ({ name: i.name, sub: i.category?.name, on: i.is_available, labels: ['Available', 'Unavailable'] });
const tableRow = (t) => ({ name: t.table_number, on: t.is_active });

const STATS = {
  categories: { title: 'Categories', nameLabel: 'Category', icon: Tags, to: '/admin/categories', fetch: (p) => listCategories({ ...p, sort_by: 'sort_order' }), row: (c) => ({ name: c.name, on: c.is_active }) },
  items: { title: 'Items', nameLabel: 'Item', nameWidth: '45%', hasDetail: true, detailLabel: 'Category', icon: Package, to: '/admin/items', fetch: listItems, row: itemRow },
  available: { title: 'Available items', nameLabel: 'Item', nameWidth: '45%', hasDetail: true, detailLabel: 'Category', icon: CheckCircle2, to: '/admin/items', fetch: (p) => listItems({ ...p, is_available: 1 }), row: itemRow },
  unavailable: { title: 'Unavailable items', nameLabel: 'Item', nameWidth: '45%', hasDetail: true, detailLabel: 'Category', icon: CircleX, to: '/admin/items', fetch: (p) => listItems({ ...p, is_available: 0 }), row: itemRow },
  featured: { title: 'Recommended items', nameLabel: 'Item', nameWidth: '45%', hasDetail: true, detailLabel: 'Category', icon: Star, to: '/admin/items', fetch: (p) => listItems({ ...p, is_featured: 1 }), row: itemRow },
  notFeatured: { title: 'Not recommended items', nameLabel: 'Item', nameWidth: '45%', hasDetail: true, detailLabel: 'Category', icon: StarOff, to: '/admin/items', fetch: (p) => listItems({ ...p, is_featured: 0 }), row: itemRow },
  tables: { title: 'QR Codes', nameLabel: 'QR Code', nameWidth: '22%', hasDetail: true, icon: QrCode, to: '/admin/tables', fetch: listTables, row: tableRow },
  qr: { title: 'Active QR codes', nameLabel: 'QR Code', nameWidth: '22%', hasDetail: true, icon: QrCode, to: '/admin/tables', fetch: (p) => listTables({ ...p, is_active: 1 }), row: tableRow },
};

/** "Quick actions" button that opens a popup list of shortcuts. Closes on outside click, Escape or choosing one. */
function QuickActionsMenu() {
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

  return (
    <div className="dash-menu" ref={ref}>
      <button type="button" className="btn btn-primary btn-ic" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Zap size={16} aria-hidden="true" />
        Quick actions
      </button>
      {open && (
        <div className="dash-menu-list" role="menu">
          {QUICK_ACTIONS.map(({ to, label, icon: Icon, tone }) => (
            <Link key={to} to={to} role="menuitem" className="dash-action" onClick={() => setOpen(false)}>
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

export default function Dashboard() {
  const { packageKey } = useOutletContext();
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
    <div className={isDoubleGold ? 'admin-dashboard-double-gold' : undefined}>
      <PageHeader
        title="Dashboard"
        subtitle={shop.name ? `Overview of ${shop.name}` : 'Overview of your shop'}
        actions={
          <div className="dashboard-actions d-flex flex-wrap gap-2">
            <QuickActionsMenu />
            <button type="button" className="btn btn-outline-secondary btn-ic" onClick={load}>
              <RefreshCw size={16} aria-hidden="true" />
              Refresh
            </button>
          </div>
        }
      />

      <div className="dash-top">
        <div className="dash-stats-wrap">
          <div className="card dash-card">
            <div className="card-header dash-card-head">
              <span className="dash-card-icon">
                <LayoutDashboard size={18} aria-hidden="true" />
              </span>
              <h2 className="dash-card-title">{isDoubleGold ? 'Shop overview' : 'Overview'}</h2>
              {isDoubleGold && <span className="dash-mobile-hint">Tap a tile to view details</span>}
            </div>
            <div className="dash-stats">
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat(STATS.categories)} label="Categories" value={stats.total_categories} icon={Tags} />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat(STATS.items)} label="Items" value={stats.total_items} icon={Package} />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat(STATS.available)} label="Available" value={stats.available_items} icon={CheckCircle2} tone="success" />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat(STATS.unavailable)} label="Unavailable" value={stats.unavailable_items} icon={CircleX} tone="danger" />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat(STATS.featured)} label="Recommended" value={stats.featured_items} icon={Star} tone="warning" />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat(STATS.notFeatured)} label="Not recommended" value={stats.not_featured_items} icon={StarOff} />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat(STATS.tables)} label="QR Codes" value={stats.total_tables} icon={QrCode} />
              </div>
              <div className="dash-stat">
                <StatCard onClick={() => setOpenStat(STATS.qr)} label="Active QR codes" value={stats.active_qr_codes} icon={QrCode} tone="success" />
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
              <Link to="/admin/items" className="dash-view-all">
                View all
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </div>
            {!recentResult && recentLoading ? (
              <LoadingBlock />
            ) : recent.length === 0 ? (
              <EmptyState icon={Package} title="No items yet" action={<Link to="/admin/items?new=1" className="btn btn-primary btn-ic"><Plus size={16} aria-hidden="true" />Add item</Link>}>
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
                            {item.image_url ? (
                              <img src={item.image_url} alt="" className="dash-thumb" />
                            ) : (
                              <span className="dash-thumb dash-thumb-empty" aria-hidden="true">
                                <ImageIcon size={16} />
                              </span>
                            )}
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
