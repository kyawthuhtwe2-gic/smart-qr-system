import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, CheckCircle2, CircleX, Image as ImageIcon, ListChecks, Plus, QrCode, RefreshCw, Settings, Tags, TableProperties, UtensilsCrossed, Zap } from 'lucide-react';
import { fetchDashboard } from '../../api/dashboard';
import { listCategories } from '../../api/categories';
import { listMenuItems } from '../../api/menuItems';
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
  { to: '/admin/menu-items/new', label: 'Add menu item', icon: Plus, tone: 'primary' },
  { to: '/admin/categories/new', label: 'Add category', icon: Tags, tone: 'info' },
  { to: '/admin/tables/new', label: 'Add table', icon: TableProperties, tone: 'success' },
  { to: '/admin/settings', label: 'Management settings', icon: Settings, tone: 'warning' },
];

const itemRow = (i) => ({ name: i.name, sub: i.category?.name, on: i.is_available, labels: ['Available', 'Unavailable'] });
const tableRow = (t) => ({ name: t.table_number, sub: t.menu_url, on: t.is_active });

const STATS = {
  categories: { title: 'Categories', nameLabel: 'Category', icon: Tags, to: '/admin/categories', fetch: (p) => listCategories({ ...p, sort_by: 'sort_order' }), row: (c) => ({ name: c.name, on: c.is_active }) },
  items: { title: 'Menu items', nameLabel: 'Item', nameWidth: '45%', hasDetail: true, detailLabel: 'Category', icon: UtensilsCrossed, to: '/admin/menu-items', fetch: listMenuItems, row: itemRow },
  available: { title: 'Available items', nameLabel: 'Item', nameWidth: '45%', hasDetail: true, detailLabel: 'Category', icon: CheckCircle2, to: '/admin/menu-items', fetch: (p) => listMenuItems({ ...p, is_available: 1 }), row: itemRow },
  unavailable: { title: 'Unavailable items', nameLabel: 'Item', nameWidth: '45%', hasDetail: true, detailLabel: 'Category', icon: CircleX, to: '/admin/menu-items', fetch: (p) => listMenuItems({ ...p, is_available: 0 }), row: itemRow },
  tables: { title: 'Tables', nameLabel: 'Table', nameWidth: '22%', hasDetail: true, detailLabel: 'Menu link', icon: TableProperties, to: '/admin/tables', fetch: listTables, row: tableRow },
  qr: { title: 'Active QR codes', nameLabel: 'Table', nameWidth: '22%', hasDetail: true, detailLabel: 'Menu link', icon: QrCode, to: '/admin/tables', fetch: (p) => listTables({ ...p, is_active: 1 }), row: tableRow },
};

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_DASHBOARD_PAGE_SIZE, 10) || 6;

export default function Dashboard() {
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
    listMenuItems({ page, per_page: PAGE_SIZE, sort_by: 'updated_at', sort_dir: 'desc' })
      .then((r) => active && setRecentResult(r))
      .catch(() => active && setRecentResult(null))
      .finally(() => active && setRecentLoading(false));
    return () => {
      active = false;
    };
  }, [page, state.data]);

  if (state.loading) {
    return <LoadingBlock />;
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

  const { stats, Management } = state.data;
  const recent = recentResult?.data ?? [];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={Management.name ? `Overview of ${Management.name}` : 'Overview of your Management'}
        actions={
          <button type="button" className="btn btn-outline-secondary btn-ic" onClick={load}>
            <RefreshCw size={16} aria-hidden="true" />
            Refresh
          </button>
        }
      />

      <div className="dash-stats">
        <div className="dash-stat">
          <StatCard onClick={() => setOpenStat(STATS.categories)} label="Categories" value={stats.total_categories} icon={Tags} />
        </div>
        <div className="dash-stat">
          <StatCard onClick={() => setOpenStat(STATS.items)} label="Menu items" value={stats.total_menu_items} icon={UtensilsCrossed} />
        </div>
        <div className="dash-stat">
          <StatCard onClick={() => setOpenStat(STATS.available)} label="Available" value={stats.available_items} icon={CheckCircle2} tone="success" />
        </div>
        <div className="dash-stat">
          <StatCard onClick={() => setOpenStat(STATS.unavailable)} label="Unavailable" value={stats.unavailable_items} icon={CircleX} tone="danger" />
        </div>
        <div className="dash-stat">
          <StatCard onClick={() => setOpenStat(STATS.tables)} label="Tables" value={stats.total_tables} icon={TableProperties} />
        </div>
        <div className="dash-stat">
          <StatCard onClick={() => setOpenStat(STATS.qr)} label="Active QR codes" value={stats.active_qr_codes} icon={QrCode} tone="success" />
        </div>
      </div>

      <div className="row g-3 g-xl-4 align-items-start dash-main">
        <div className="col-12 col-xl-4">
          <div className="card dash-card">
            <div className="card-header dash-card-head">
              <span className="dash-card-icon">
                <Zap size={18} aria-hidden="true" />
              </span>
              <h2 className="dash-card-title">Quick actions</h2>
            </div>
            <div className="dash-actions">
              {QUICK_ACTIONS.map(({ to, label, icon: Icon, tone }) => (
                <Link key={to} to={to} className="dash-action">
                  <span className={`dash-action-icon tone-${tone}`}>
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="dash-action-label">{label}</span>
                  <ChevronRight size={18} className="dash-action-chevron" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="col-12 col-xl-8">
          <div className="card dash-card">
            <div className="card-header dash-card-head">
              <span className="dash-card-icon">
                <ListChecks size={18} aria-hidden="true" />
              </span>
              <h2 className="dash-card-title">Recent menu updates</h2>
              <Link to="/admin/menu-items" className="dash-view-all">
                View all
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </div>
            {!recentResult && recentLoading ? (
              <LoadingBlock />
            ) : recent.length === 0 ? (
              <EmptyState icon={UtensilsCrossed} title="No menu items yet" action={<Link to="/admin/menu-items/new" className="btn btn-primary btn-ic"><Plus size={16} aria-hidden="true" />Add menu item</Link>}>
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
                      <th className="col-status">Status</th>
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
                            </span>
                          </div>
                        </td>
                        <td data-label="Category">{item.category?.name && <span className="app-badge app-badge-primary">{item.category.name}</span>}</td>
                        <td data-label="Price" className="text-end fw-semibold text-nowrap dash-price">
                          {formatPrice(item.price, Management.currency)}
                        </td>
                        <td data-label="Status">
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
