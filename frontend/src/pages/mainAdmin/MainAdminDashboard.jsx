import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, Crown, RefreshCw, Store, Gem } from 'lucide-react';
import { fetchDashboard } from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import Alert from '../../components/common/Alert';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import { LoadingBlock } from '../../components/common/Spinner';

const CARDS = [
  { key: 'total_shops', label: 'Total shops', icon: Store },
  { key: 'active_shops', label: 'Active shops', icon: CircleCheck, tone: 'success' },
  { key: 'gold_shops', label: 'Gold shops', icon: Crown, tone: 'warning' },
  { key: 'double_gold_shops', label: 'Double Gold shops', icon: Gem },
];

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

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Overview of all shops"
        actions={
          <button type="button" className="btn btn-outline-secondary btn-ic" onClick={load}>
            <RefreshCw size={16} aria-hidden="true" />
            Refresh
          </button>
        }
      />
      <div className="card dash-card mb-4">
        <div className="card-header dash-card-head">
          <span className="dash-card-icon"><Store size={18} aria-hidden="true" /></span>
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
      <div className="d-flex flex-wrap gap-2">
        <Link to="/main-admin/shop-admins" className="btn btn-primary">Manage Shop Admins</Link>
        <Link to="/main-admin/packages" className="btn btn-outline-primary">Manage Packages</Link>
      </div>
    </div>
  );
}
