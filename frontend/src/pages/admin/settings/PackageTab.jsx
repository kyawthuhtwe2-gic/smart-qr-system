import { useEffect, useState } from 'react';
import { CircleCheck, Lock, RefreshCw } from 'lucide-react';
import { parseApiError } from '../../../api/client';
import { getPackage } from '../../../api/settings';
import Alert from '../../../components/common/Alert';
import { LoadingBlock } from '../../../components/common/Spinner';
import SyncDialog from './SyncDialog';

const PACKAGES = [
  { key: 'gold', label: 'Gold', blurb: 'Digital menu with QR codes.' },
  { key: 'double_gold', label: 'Double Gold', blurb: 'Everything in Gold plus sales, invoices, reports and warehouse.' },
];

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
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [syncOpen, setSyncOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getPackage()
      .then((data) => {
        if (active) {
          setInfo(data);
          setSelected(data.package); // my package is selected by default
        }
      })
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

  const included = new Set(info.packages[selected] || []);
  const canSync = info.features.includes('sync');
  const viewing = PACKAGES.find((p) => p.key === selected);

  return (
    <div style={{ maxWidth: 720 }}>
      <div className="row g-3 mb-3" role="radiogroup" aria-label="Packages">
        {PACKAGES.map(({ key, label, blurb }) => {
          const active = selected === key;
          const mine = info.package === key;
          return (
            <div className="col-12 col-sm-6" key={key}>
              <button
                type="button"
                role="radio"
                aria-checked={active}
                className={`card w-100 text-start h-100 ${active ? 'border-primary' : ''}`}
                style={active ? { boxShadow: '0 0 0 1px var(--bs-primary)' } : undefined}
                onClick={() => setSelected(key)}
              >
                <span className="card-body">
                  <span className="d-flex justify-content-between align-items-center gap-2 mb-1">
                    <span className="h5 mb-0">{label}</span>
                    {mine && <span className="badge text-bg-primary">My package</span>}
                  </span>
                  <span className="small text-secondary d-block">{blurb}</span>
                </span>
              </button>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="card-body">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
            <h2 className="h6 text-secondary text-uppercase mb-0">
              {viewing?.label} features{info.package === selected ? ' (my package)' : ''}
            </h2>
            {canSync && info.package === selected && (
              <button type="button" className="btn btn-primary btn-ic" onClick={() => setSyncOpen(true)}>
                <RefreshCw size={17} aria-hidden="true" />
                Sync
              </button>
            )}
          </div>

          <ul className="list-unstyled mb-0">
            {FEATURES.map(({ key, label }) => {
              const on = included.has(key);
              return (
                <li key={key} className={`d-flex align-items-center gap-2 py-1${on ? '' : ' text-secondary'}`}>
                  {on ? <CircleCheck size={17} className="text-success" aria-hidden="true" /> : <Lock size={17} aria-hidden="true" />}
                  <span>{label}</span>
                  {!on && <span className="small">(not included)</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {syncOpen && <SyncDialog onClose={() => setSyncOpen(false)} />}
    </div>
  );
}
