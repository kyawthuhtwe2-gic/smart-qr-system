import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChartColumn, ChartLine, ChartPie, ChevronRight, CircleCheck, CircleX, Clock, Crown, Gem, LayoutDashboard, Package, Plus, RefreshCw, Store, TriangleAlert, Zap } from 'lucide-react';
import { fetchDashboard } from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import Alert from '../../components/common/Alert';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import { LoadingBlock } from '../../components/common/Spinner';
import ChartCard from '../../components/charts/ChartCard';
import LineChart from '../../components/charts/LineChart';
import BarChart from '../../components/charts/BarChart';
import DonutChart from '../../components/charts/DonutChart';
import MainAdminStatDialog from './MainAdminStatDialog';
import PackageOverview from './PackageOverview';

const CARDS = [
  { key: 'total_shops', label: 'Total accounts', icon: Store },
  { key: 'active_shops', label: 'Active accounts', icon: CircleCheck, tone: 'success' },
  { key: 'inactive_shops', label: 'Inactive accounts', icon: CircleX, tone: 'danger' },
  { key: 'available_packages', label: 'Available packages', icon: Package },
  { key: 'silver_shops', label: 'Silver packages', icon: Gem, tone: 'warning' },
  { key: 'gold_shops', label: 'Gold packages', icon: Crown },
  { key: 'package_alerts', label: 'Warning accounts', icon: TriangleAlert, tone: 'danger' },
  { key: 'expired_accounts', label: 'Expired accounts', icon: Clock, tone: 'danger' },
  { key: 'suspended_accounts', label: 'Suspended accounts', icon: CircleX, tone: 'danger' },
];

const KIND_LABELS = { expired: 'Expired', suspended: 'Suspended', expiring: 'Expiring soon' };
const PACKAGE_LABELS = { silver: 'Silver', gold: 'Gold' };
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : '-');
const DASHBOARD_TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'packages', label: 'Available packages', icon: Package },
  { key: 'warnings', label: 'Warning accounts', icon: TriangleAlert },
  { key: 'expired', label: 'Expired accounts', icon: Clock },
  { key: 'suspended', label: 'Suspended accounts', icon: CircleX },
];

const QUICK_ACTIONS = [
  { to: '/main-admin/shops', label: 'Manage accounts', icon: Plus, tone: 'primary' },
];

/** "quick" button that opens a popup list of shortcuts (same control as the shop dashboard). */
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
      <button type="button" className="btn btn-primary btn-ic" aria-label="quick" title="quick" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Zap size={16} aria-hidden="true" />
        <span className="d-none d-sm-inline">Quick</span>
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

function WarningAccountsTable({ title, shops, emptyMessage, count = shops.length }) {
  return (
    <div className="card dash-card">
      <div className="card-header dash-card-head">
        <span className="dash-card-icon"><TriangleAlert size={18} aria-hidden="true" /></span>
        <h2 className="dash-card-title">{title}</h2>
        <Link to="/main-admin/shops" className="btn btn-sm btn-outline-secondary ms-auto">View accounts</Link>
      </div>
      <div className="table-responsive">
        <table className="table app-table responsive-table align-middle mb-0">
          <thead>
            <tr>
              <th className="col-no">No</th>
              <th>Account</th>
              <th>Admin</th>
              <th>Package</th>
              <th>Expires</th>
              <th className="col-status">Warning</th>
            </tr>
          </thead>
          <tbody>
            {shops.length === 0 ? (
              <tr><td colSpan={6} className="text-center text-secondary py-4">{emptyMessage}</td></tr>
            ) : shops.map((shop, index) => (
              <tr key={shop.id}>
                <td data-label="No">{index + 1}</td>
                <td data-label="Account" className="fw-semibold">{shop.name}</td>
                <td data-label="Admin">{shop.admin_email || '-'}</td>
                <td data-label="Package">{PACKAGE_LABELS[shop.package_key] || '-'}</td>
                <td data-label="Expires">{fmtDate(shop.expires_at)}</td>
                <td data-label="Warning">
                  <span className={`app-badge ${shop.kind === 'expiring' ? 'app-badge-warning' : 'app-badge-danger'}`}>
                    {shop.kind === 'expiring' ? <Clock size={14} aria-hidden="true" /> : <CircleX size={14} aria-hidden="true" />}
                    {KIND_LABELS[shop.kind]}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {count > shops.length && (
        <div className="card-footer text-secondary small">
          Showing {shops.length} of {count} accounts.
        </div>
      )}
    </div>
  );
}

export default function MainAdminDashboard() {
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [openStat, setOpenStat] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const closeStat = useCallback(() => setOpenStat(null), []);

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

  if (state.loading) {
    return <LoadingBlock page />;
  }

  if (state.error) {
    return (
      <Alert action={<button type="button" className="btn btn-sm btn-outline-danger btn-ic" onClick={load}><RefreshCw size={15} aria-hidden="true" />Retry</button>}>
        {state.error}
      </Alert>
    );
  }

  const { data } = state;
  const monthly = data.monthly || [];
  const growth = monthly.map((m) => ({ label: m.label, value: m.total_shops }));
  const added = monthly.map((m) => ({ label: m.label, value: m.new_shops }));
  const warnings = data.package_warnings || { expired: 0, expiring_soon: 0, suspended: 0, expiring_days: 7, account_count: 0, shops: [], expired_shops: [], suspended_shops: [] };
  const warningCount = warnings.account_count ?? warnings.shops.length;
  const expiredShops = warnings.expired_shops ?? warnings.shops.filter((shop) => shop.kind === 'expired');
  const suspendedShops = warnings.suspended_shops ?? warnings.shops.filter((shop) => shop.package_status === 'suspended' || shop.kind === 'suspended');
  const tabCounts = { warnings: warningCount, expired: warnings.expired, suspended: warnings.suspended };
  const cardValue = (key) => {
    if (key === 'inactive_shops') return Math.max(0, data.total_shops - data.active_shops);
    if (key === 'available_packages') return 2;
    if (key === 'package_alerts') return warningCount;
    if (key === 'expired_accounts') return warnings.expired;
    if (key === 'suspended_accounts') return warnings.suspended;
    return data[key];
  };
  const packages = [
    { name: 'Silver', value: data.silver_shops, cls: 'viz-s1' },
    { name: 'Gold', value: data.gold_shops, cls: 'viz-s2' },
  ];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Manage accounts, packages, and warnings"
        nowrap
        actions={
          <div className="dashboard-actions d-flex gap-2">
            <QuickActionsMenu />
            <button type="button" className="btn btn-outline-secondary btn-ic" aria-label="Refresh" title="Refresh" onClick={load}>
              <RefreshCw size={16} aria-hidden="true" />
              <span className="d-none d-sm-inline">Refresh</span>
            </button>
          </div>
        }
      />
      <ul className="nav settings-tabs mb-4" role="tablist" aria-label="Dashboard sections">
        {DASHBOARD_TABS.map(({ key, label, icon: Icon }) => (
          <li key={key} className="nav-item">
            <button
              type="button"
              role="tab"
              id={`main-admin-tab-${key}`}
              aria-selected={activeTab === key}
              aria-controls={`main-admin-panel-${key}`}
              className={`nav-link btn-ic d-flex ${activeTab === key ? 'active' : ''}`}
              onClick={() => setActiveTab(key)}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
              {tabCounts[key] !== undefined && (
                <span className={`dash-tab-badge ${tabCounts[key] > 0 ? 'dash-tab-badge-danger' : 'dash-tab-badge-muted'}`} aria-label={`${tabCounts[key]} accounts`}>
                  {tabCounts[key]}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      {activeTab === 'overview' && (
        <div id="main-admin-panel-overview" role="tabpanel" aria-labelledby="main-admin-tab-overview" tabIndex={0}>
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
                  {CARDS.map(({ key, label, icon, tone }) => (
                    <div className="dash-stat" key={key}>
                      <StatCard
                        onClick={() => (key === 'available_packages' ? setActiveTab('packages') : setOpenStat({ key, label, icon }))}
                        label={label}
                        value={cardValue(key)}
                        icon={icon}
                        tone={tone}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="dash-charts mt-4">
            <ChartCard icon={ChartLine} title="Account growth" subtitle="Total accounts, last 6 months" columns={['Month', 'Total accounts']} rows={monthly.map((m) => [m.label, m.total_shops])}>
              <LineChart points={growth} seriesLabel="Total accounts" />
            </ChartCard>
            <ChartCard icon={ChartColumn} title="New accounts" subtitle="Added per month" columns={['Month', 'New accounts']} rows={monthly.map((m) => [m.label, m.new_shops])}>
              <BarChart points={added} seriesLabel="New accounts" />
            </ChartCard>
            <ChartCard icon={ChartPie} title="Packages" subtitle="Accounts by package" columns={['Package', 'Accounts']} rows={packages.map((p) => [p.name, p.value])}>
              <DonutChart slices={packages} centerLabel="Accounts" />
            </ChartCard>
          </div>
        </div>
      )}

      {activeTab === 'packages' && (
        <div id="main-admin-panel-packages" role="tabpanel" aria-labelledby="main-admin-tab-packages" tabIndex={0}>
          <PackageOverview />
        </div>
      )}

      {activeTab === 'warnings' && (
        <div id="main-admin-panel-warnings" role="tabpanel" aria-labelledby="main-admin-tab-warnings" tabIndex={0}>
          <WarningAccountsTable title="Warning accounts" shops={warnings.shops} count={warningCount} emptyMessage="No warning accounts." />
        </div>
      )}

      {activeTab === 'expired' && (
        <div id="main-admin-panel-expired" role="tabpanel" aria-labelledby="main-admin-tab-expired" tabIndex={0}>
          <WarningAccountsTable title="Expired accounts" shops={expiredShops} count={warnings.expired} emptyMessage="No expired accounts." />
        </div>
      )}

      {activeTab === 'suspended' && (
        <div id="main-admin-panel-suspended" role="tabpanel" aria-labelledby="main-admin-tab-suspended" tabIndex={0}>
          <WarningAccountsTable title="Suspended accounts" shops={suspendedShops} count={warnings.suspended} emptyMessage="No suspended accounts." />
        </div>
      )}
      {openStat && <MainAdminStatDialog stat={openStat} expiringDays={warnings.expiring_days} onClose={closeStat} />}
    </div>
  );
}
