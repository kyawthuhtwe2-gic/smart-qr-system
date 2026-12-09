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

  const canSync = info.features.includes('sync');

  return (
    <div style={{ maxWidth: 900 }}>
      <div className="row g-3">
        {PACKAGES.map(({ key, label, blurb }) => {
          const mine = info.package === key;
          const included = new Set(info.packages[key] || []);
          return (
            <div className="col-12 col-md-6" key={key}>
              <section className={`card h-100${mine ? ' border-primary' : ''}`} style={mine ? { boxShadow: '0 0 0 1px var(--bs-primary)' } : undefined} aria-label={`${label} package`}>
                <div className="card-body d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                    <h2 className="h5 mb-0">{label}</h2>
                    {mine && <span className="badge text-bg-primary">My package</span>}
                  </div>
                  <p className="small text-secondary">{blurb}</p>

                  <ul className="list-unstyled mb-3">
                    {FEATURES.map(({ key: featureKey, label: featureLabel }) => {
                      const on = included.has(featureKey);
                      return (
                        <li key={featureKey} className={`d-flex align-items-center gap-2 py-1${on ? '' : ' text-secondary'}`}>
                          {on ? <CircleCheck size={17} className="text-success flex-shrink-0" aria-hidden="true" /> : <Lock size={17} className="flex-shrink-0" aria-hidden="true" />}
                          <span>{featureLabel}</span>
                        </li>
                      );
                    })}
                  </ul>

                  {mine && canSync && (
                    <button type="button" className="btn btn-primary btn-ic mt-auto align-self-start" onClick={() => setSyncOpen(true)}>
                      <RefreshCw size={17} aria-hidden="true" />
                      Sync
                    </button>
                  )}
                </div>
              </section>
            </div>
          );
        })}
      </div>
      {syncOpen && <SyncDialog onClose={() => setSyncOpen(false)} />}
    </div>
  );
}
