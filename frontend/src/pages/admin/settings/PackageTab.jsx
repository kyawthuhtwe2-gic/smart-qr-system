import { useEffect, useState } from 'react';
import { CircleCheck, Lock, RefreshCw } from 'lucide-react';
import { parseApiError } from '../../../api/client';
import { getPackage } from '../../../api/settings';
import Alert from '../../../components/common/Alert';
import { LoadingBlock } from '../../../components/common/Spinner';
import SyncDialog from './SyncDialog';

const PACKAGE_LABELS = { gold: 'Gold', double_gold: 'Double Gold' };

const FEATURES = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'categories', label: 'Categories' },
  { key: 'items', label: 'Items' },
  { key: 'qr_codes', label: 'QR codes' },
  { key: 'shop_settings', label: 'Shop settings' },
  { key: 'menu_customization', label: 'Menu customization' },
  { key: 'business_card', label: 'Business card' },
  { key: 'sales', label: 'Sales (point of sale)' },
  { key: 'invoices', label: 'Invoices' },
  { key: 'reports', label: 'Reports' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'warehouse', label: 'Warehouse and stock' },
  { key: 'sync', label: 'Database sync' },
];

export default function PackageTab() {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [syncOpen, setSyncOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getPackage()
      .then((data) => active && setInfo(data))
      .catch((err) => active && setError(parseApiError(err).message));
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return <Alert>{error}</Alert>;
  }
  if (!info) {
    return <LoadingBlock />;
  }

  const included = new Set(info.features);
  const canSync = included.has('sync');

  return (
    <div className="card" style={{ maxWidth: 720 }}>
      <div className="card-body">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
          <div>
            <div className="small text-secondary text-uppercase">My package</div>
            <div className="h4 mb-0">{PACKAGE_LABELS[info.package] || info.package}</div>
          </div>
          {canSync && (
            <button type="button" className="btn btn-primary btn-ic" onClick={() => setSyncOpen(true)}>
              <RefreshCw size={17} aria-hidden="true" />
              Sync
            </button>
          )}
        </div>

        <h2 className="h6 text-secondary text-uppercase mb-2">Features</h2>
        <ul className="list-unstyled mb-0">
          {FEATURES.map(({ key, label }) => {
            const on = included.has(key);
            return (
              <li key={key} className={`d-flex align-items-center gap-2 py-1${on ? '' : ' text-secondary'}`}>
                {on ? <CircleCheck size={17} className="text-success" aria-hidden="true" /> : <Lock size={17} aria-hidden="true" />}
                <span>{label}</span>
                {!on && <span className="small">(not in your package)</span>}
              </li>
            );
          })}
        </ul>
      </div>
      {syncOpen && <SyncDialog onClose={() => setSyncOpen(false)} />}
    </div>
  );
}
