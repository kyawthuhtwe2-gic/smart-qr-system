import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CircleX, Plus, QrCode, RefreshCw, Settings, Tags, TableProperties, UtensilsCrossed } from 'lucide-react';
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

const QUICK_ACTIONS = [
  { to: '/admin/menu-items/new', label: 'Add menu item', icon: Plus },
  { to: '/admin/categories/new', label: 'Add category', icon: Tags },
  { to: '/admin/tables/new', label: 'Add table', icon: TableProperties },
  { to: '/admin/settings', label: 'Restaurant settings', icon: Settings },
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

  const { stats, restaurant } = state.data;
  const recent = recentResult?.data ?? [];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={restaurant.name ? `Overview of ${restaurant.name}` : 'Overview of your restaurant'}
        actions={
          <button type="button" className="btn btn-outline-secondary btn-ic" onClick={load}>
            <RefreshCw size={16} aria-hidden="true" />
            Refresh
          </button>
        }
      />

      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-4 col-xl-2">
          <StatCard onClick={() => setOpenStat(STATS.categories)} label="Categories" value={stats.total_categories} icon={Tags} />
        </div>
        <div className="col-6 col-lg-4 col-xl-2">
          <StatCard onClick={() => setOpenStat(STATS.items)} label="Menu items" value={stats.total_menu_items} icon={UtensilsCrossed} />
        </div>
        <div className="col-6 col-lg-4 col-xl-2">
          <StatCard onClick={() => setOpenStat(STATS.available)} label="Available" value={stats.available_items} icon={CheckCircle2} tone="success" />
        </div>
        <div className="col-6 col-lg-4 col-xl-2">
          <StatCard onClick={() => setOpenStat(STATS.unavailable)} label="Unavailable" value={stats.unavailable_items} icon={CircleX} tone="danger" />
        </div>
        <div className="col-6 col-lg-4 col-xl-2">
          <StatCard onClick={() => setOpenStat(STATS.tables)} label="Tables" value={stats.total_tables} icon={TableProperties} />
        </div>
        <div className="col-6 col-lg-4 col-xl-2">
          <StatCard onClick={() => setOpenStat(STATS.qr)} label="Active QR codes" value={stats.active_qr_codes} icon={QrCode} tone="success" />
        </div>
      </div>

      <div className="row g-3 align-items-start">
        <div className="col-12 col-lg-4">
          <div className="card">
            <div className="card-header card-title-ic">Quick actions</div>
            <div className="list-group list-group-flush">
              {QUICK_ACTIONS.map(({ to, label, icon: Icon }) => (
                <Link key={to} to={to} className="list-group-item list-group-item-action d-flex align-items-center gap-3 bg-transparent">
                  <Icon size={18} className="text-primary" aria-hidden="true" />
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-8">
          <div className="card">
            <div className="card-header card-title-ic">Recent menu updates</div>
            {!recentResult && recentLoading ? (
              <LoadingBlock />
            ) : recent.length === 0 ? (
              <EmptyState icon={UtensilsCrossed} title="No menu items yet" action={<Link to="/admin/menu-items/new" className="btn btn-primary btn-ic"><Plus size={16} aria-hidden="true" />Add menu item</Link>}>
                Items you add will show up here.
              </EmptyState>
            ) : (
              <div className="table-responsive">
                <table className="table app-table responsive-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th className="col-no">No</th>
                      <th>Item</th>
                      <th>Category</th>
                      <th className="col-price text-end">Price</th>
                      <th className="col-status">Status</th>
                      <th className="col-date">Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((item, index) => (
                      <tr key={item.id}>
                        <td data-label="No">{(page - 1) * PAGE_SIZE + index + 1}</td>
                        <td data-label="Item" className="fw-semibold">
                          {item.name}
                        </td>
                        <td data-label="Category">{item.category?.name}</td>
                        <td data-label="Price" className="text-end">
                          {formatPrice(item.price, restaurant.currency)}
                        </td>
                        <td data-label="Status">
                          <StatusBadge on={item.is_available} labels={['Available', 'Unavailable']} />
                        </td>
                        <td data-label="Updated" className="text-nowrap text-secondary">
                          {new Date(item.updated_at).toLocaleString()}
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
