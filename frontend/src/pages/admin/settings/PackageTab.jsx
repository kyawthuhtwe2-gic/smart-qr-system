import { useEffect, useState } from 'react';
import { CircleCheck, Lock } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { parseApiError } from '../../../api/client';
import { activatePackage, getPackage } from '../../../api/settings';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import FormField from '../../../components/forms/FormField';
import { notifyPackageUpdated } from '../../../hooks/useBranding';
import { LoadingBlock } from '../../../components/common/Spinner';
import SyncDialog from './SyncDialog';

const PACKAGES = [
  { key: 'gold', label: 'Gold', blurb: 'Digital menu with QR codes.' },
  { key: 'double_gold', label: 'Double Gold', blurb: 'Everything in Gold plus sales, invoices, reports, warehouse, expenses and employees with per-employee permissions.' },
];

const FEATURES = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'categories', label: 'Categories' },
  { key: 'items', label: 'Items' },
  { key: 'qr_codes', label: 'QR codes' },
  { key: 'sales', label: 'Sales (point of sale)' },
  { key: 'invoices', label: 'Invoices' },
  { key: 'warehouse', label: 'Warehouse and stock' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'employees', label: 'Employees' },
  { key: 'reports', label: 'Reports' },
  { key: 'shop_settings', label: 'Shop settings' },
  { key: 'menu_customization', label: 'Menu customization' },
  { key: 'business_card', label: 'Business card' },
];

export default function PackageTab() {
  const { can } = useOutletContext();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [syncOpen, setSyncOpen] = useState(false);
  const [activationOpen, setActivationOpen] = useState(false);
  const [productKey, setProductKey] = useState('');
  const [activating, setActivating] = useState(false);
  const [activationError, setActivationError] = useState('');
  const [activationErrors, setActivationErrors] = useState({});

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

  const submitActivation = async (event) => {
    event.preventDefault();
    setActivating(true);
    setActivationError('');
    setActivationErrors({});
    try {
      const activated = await activatePackage(productKey);
      setInfo(activated);
      notifyPackageUpdated(activated.package);
      setActivationOpen(false);
      setProductKey('');
      setSyncOpen(true);
    } catch (requestError) {
      const parsed = parseApiError(requestError);
      setActivationError(parsed.message);
      setActivationErrors(parsed.errors);
    } finally {
      setActivating(false);
    }
  };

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

                  {key === 'double_gold' && info.package === 'gold' && can(['package_buy']) && (
                    <button type="button" className="btn btn-primary mt-auto align-self-start" onClick={() => setActivationOpen(true)}>
                      Upgrade to Double Gold
                    </button>
                  )}
                </div>
              </section>
            </div>
          );
        })}
      </div>
      {activationOpen && (
        <FormDialog
          title="Upgrade to Double Gold"
          submitLabel="Upgrade"
          showSubmitIcon={false}
          submitting={activating}
          onSubmit={submitActivation}
          onClose={() => !activating && setActivationOpen(false)}
        >
          {activationError && <Alert>{activationError}</Alert>}
          <FormField
            label="Product key"
            name="product_key"
            type="password"
            autoComplete="off"
            value={productKey}
            errors={activationErrors}
            onChange={(event) => {
              setProductKey(event.target.value);
              setActivationError('');
              setActivationErrors({});
            }}
            required
          />
        </FormDialog>
      )}
      {syncOpen && (
        <SyncDialog
          title="Double Gold activated"
          successMessage="Double Gold is active and synced"
          onClose={() => setSyncOpen(false)}
        />
      )}
    </div>
  );
}
