import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChartColumn, ChartLine, ChartPie, ChevronRight, CircleCheck, Crown, Gem, LayoutDashboard, PackageCheck, Plus, RefreshCw, Store, Zap } from 'lucide-react';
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

const CARDS = [
  { key: 'total_shops', label: 'Total shops', icon: Store },
  { key: 'active_shops', label: 'Active shops', icon: CircleCheck, tone: 'success' },
  { key: 'gold_shops', label: 'Gold shops', icon: Crown, tone: 'warning' },
  { key: 'double_gold_shops', label: 'Double Gold shops', icon: Gem },
];

const QUICK_ACTIONS = [
  { to: '/main-admin/shops', label: 'Manage shop admins', icon: Plus, tone: 'primary' },
  { to: '/main-admin/shops?tab=packages', label: 'Manage packages', icon: PackageCheck, tone: 'info' },
];

/** "Quick actions" button that opens a popup list of shortcuts (same control as the shop dashboard). */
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

export default function MainAdminDashboard() {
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
  const packages = [
    { name: 'Gold', value: data.gold_shops, cls: 'viz-s1' },
    { name: 'Double Gold', value: data.double_gold_shops, cls: 'viz-s2' },
  ];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Overview of all shops"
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
              <h2 className="dash-card-title">Overview</h2>
            </div>
            <div className="dash-stats">
              {CARDS.map(({ key, label, icon, tone }) => (
                <div className="dash-stat" key={key}>
                  <StatCard label={label} value={state.data[key]} icon={icon} tone={tone} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="dash-charts mt-4">
        <ChartCard icon={ChartLine} title="Shop growth" subtitle="Total shops, last 6 months" columns={['Month', 'Total shops']} rows={monthly.map((m) => [m.label, m.total_shops])}>
          <LineChart points={growth} seriesLabel="Total shops" />
        </ChartCard>
        <ChartCard icon={ChartColumn} title="New shops" subtitle="Added per month" columns={['Month', 'New shops']} rows={monthly.map((m) => [m.label, m.new_shops])}>
          <BarChart points={added} seriesLabel="New shops" />
        </ChartCard>
        <ChartCard icon={ChartPie} title="Packages" subtitle="Shops by package" columns={['Package', 'Shops']} rows={packages.map((p) => [p.name, p.value])}>
          <DonutChart slices={packages} centerLabel="Shops" />
        </ChartCard>
      </div>
    </div>
  );
}
