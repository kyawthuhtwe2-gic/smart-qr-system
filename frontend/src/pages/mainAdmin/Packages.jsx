import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, History as HistoryIcon, Pause, Play, RefreshCw, Search } from 'lucide-react';
import {
  assignPackage,
  fetchPackageHistory,
  listPackages,
  renewPackage,
  setPackageStatus,
  updatePackageExpiry,
} from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import useDebounce from '../../hooks/useDebounce';
import Alert from '../../components/common/Alert';
import PageHeader from '../../components/common/PageHeader';
import { LoadingBlock } from '../../components/common/Spinner';

const LABELS = { gold: 'Gold', double_gold: 'Double Gold' };

const fmt = (iso) => (iso ? new Date(iso).toLocaleString() : 'Never');
const toIso = (dateStr) => new Date(`${dateStr}T23:59:59`).toISOString();

function StatusBadge({ shop }) {
  if (shop.package_status === 'suspended') {
    return <span className="badge text-bg-danger">Suspended</span>;
  }
  if (shop.is_expired) {
    return <span className="badge text-bg-warning">Expired</span>;
  }
  return <span className="badge text-bg-success">Active</span>;
}

function History({ shop, onClose }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPackageHistory(shop.id).then(setRows).catch((e) => setError(parseApiError(e).message));
  }, [shop.id]);

  return (
    <div className="card mb-4">
      <div className="card-body">
        <div className="d-flex justify-content-between mb-2">
          <h2 className="h6 fw-bold mb-0">Package history: {shop.name}</h2>
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onClose}>Close</button>
        </div>
        {error && <Alert>{error}</Alert>}
        {!rows && !error && <LoadingBlock />}
        {rows && (
          <div className="table-responsive">
            <table className="table table-sm mb-0">
              <thead><tr><th>When</th><th>Action</th><th>Package</th><th>Status</th><th>Expires</th><th>By</th></tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan="6" className="text-secondary text-center">No changes recorded.</td></tr>}
                {rows.map((h) => (
                  <tr key={h.id}>
                    <td>{fmt(h.created_at)}</td>
                    <td>{h.action.replace('_', ' ')}</td>
                    <td>{LABELS[h.from_package] || '-'} &rarr; {LABELS[h.to_package] || '-'}</td>
                    <td>{h.from_status} &rarr; {h.to_status}</td>
                    <td>{fmt(h.from_expires_at)} &rarr; {fmt(h.to_expires_at)}</td>
                    <td>{h.performed_by || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Packages() {
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 300);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [historyShop, setHistoryShop] = useState(null);

  const load = useCallback(
    () =>
      listPackages(debounced)
        .then((d) => {
          setData(d);
          setError('');
        })
        .catch((e) => setError(parseApiError(e).message)),
    [debounced],
  );

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action) => {
    try {
      await action();
      await load();
    } catch (e) {
      setError(parseApiError(e).message);
    }
  };

  const changePackage = (shop, key) => {
    if (key !== shop.package_key && window.confirm(`Change ${shop.name} to ${LABELS[key]}?`)) {
      run(() => assignPackage(shop.id, key));
    }
  };

  const askDate = (message, fallback = '') => window.prompt(message, fallback);

  const editExpiry = (shop) => {
    const value = askDate('Expiration date (YYYY-MM-DD). Leave empty for no expiration.', shop.package_expires_at?.slice(0, 10) || '');
    if (value === null) {
      return;
    }
    run(() => updatePackageExpiry(shop.id, value.trim() ? toIso(value.trim()) : null));
  };

  const renew = (shop) => {
    const value = askDate('Renew until (YYYY-MM-DD, must be in the future):');
    if (value?.trim()) {
      run(() => renewPackage(shop.id, toIso(value.trim())));
    }
  };

  const toggleStatus = (shop) => {
    const suspend = shop.package_status !== 'suspended';
    if (window.confirm(`${suspend ? 'Suspend' : 'Activate'} the package of ${shop.name}?`)) {
      run(() => setPackageStatus(shop.id, suspend ? 'suspended' : 'active'));
    }
  };

  return (
    <div>
      <PageHeader title="Packages" subtitle="Assign packages, expiry and status for each shop." />
      {error && <Alert>{error}</Alert>}
      {historyShop && <History shop={historyShop} onClose={() => setHistoryShop(null)} />}
      <div className="input-group mb-3" style={{ maxWidth: 360 }}>
        <span className="input-group-text"><Search size={16} aria-hidden="true" /></span>
        <input type="search" className="form-control" placeholder="Search shop or admin email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search shops" />
      </div>
      {!data && !error && <LoadingBlock />}
      {data && (
        <div className="card"><div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr><th>Shop</th><th>Admin</th><th>Package</th><th>Status</th><th>Expires</th><th className="text-end">Actions</th></tr>
            </thead>
            <tbody>
              {data.shops.length === 0 && <tr><td colSpan="6" className="text-center text-secondary py-4">No shops found.</td></tr>}
              {data.shops.map((shop) => (
                <tr key={shop.id}>
                  <td>{shop.name}</td>
                  <td>{shop.admin_email || '-'}</td>
                  <td>
                    <select className="form-select form-select-sm" style={{ minWidth: 130 }} value={shop.package_key} aria-label={`Package of ${shop.name}`} onChange={(e) => changePackage(shop, e.target.value)}>
                      {Object.keys(data.packages).map((key) => <option key={key} value={key}>{LABELS[key]}</option>)}
                    </select>
                  </td>
                  <td><StatusBadge shop={shop} /></td>
                  <td>{fmt(shop.package_expires_at)}</td>
                  <td className="text-end text-nowrap">
                    <button type="button" className="btn btn-sm btn-outline-secondary me-1" title="Update expiration date" aria-label={`Update expiration of ${shop.name}`} onClick={() => editExpiry(shop)}><CalendarClock size={15} /></button>
                    <button type="button" className="btn btn-sm btn-outline-secondary me-1" title="Renew" aria-label={`Renew ${shop.name}`} onClick={() => renew(shop)}><RefreshCw size={15} /></button>
                    <button type="button" className="btn btn-sm btn-outline-secondary me-1" title={shop.package_status === 'suspended' ? 'Activate' : 'Suspend'} aria-label={`${shop.package_status === 'suspended' ? 'Activate' : 'Suspend'} package of ${shop.name}`} onClick={() => toggleStatus(shop)}>{shop.package_status === 'suspended' ? <Play size={15} /> : <Pause size={15} />}</button>
                    <button type="button" className="btn btn-sm btn-outline-secondary" title="History" aria-label={`History of ${shop.name}`} onClick={() => setHistoryShop(shop)}><HistoryIcon size={15} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></div>
      )}
    </div>
  );
}
