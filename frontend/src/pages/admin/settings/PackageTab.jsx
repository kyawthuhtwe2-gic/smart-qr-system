import { useCallback, useEffect, useState } from 'react';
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
import '../../../styles/package.css';

const PACKAGES = [
  { key: 'gold', label: 'Gold', blurb: 'Digital menu with QR codes.', note: 'Included with your shop' },
  { key: 'double_gold', label: 'Double Gold', blurb: 'Everything in Gold plus sales, invoices, reports, warehouse, expenses and employees with per-employee permissions.', note: 'Activated with a product key' },
];

/** Price from the API (`pricing` in the package response). No amount configured means "Contact us". */
function priceLabel(pricing) {
  if (!pricing || pricing.amount === null || pricing.amount === undefined) {
    return { main: 'Contact us', sub: '' };
  }
  let main;
  try {
    main = new Intl.NumberFormat(undefined, { style: 'currency', currency: pricing.currency, maximumFractionDigits: 2 }).format(pricing.amount);
  } catch {
    main = `${pricing.amount} ${pricing.currency}`; // unknown currency code: still show the amount
  }
  return { main, sub: pricing.period ? `per ${pricing.period}` : '' };
}

// Rows keep one fixed order on every card, grouped so the two plans line up side by side.
const FEATURE_GROUPS = [
  {
    title: 'Menu and QR',
    features: [
      { key: 'dashboard', label: 'Dashboard' },
      { key: 'categories', label: 'Categories' },
      { key: 'items', label: 'Items' },
      { key: 'qr_codes', label: 'QR codes' },
      { key: 'menu_customization', label: 'Menu customization' },
      { key: 'business_card', label: 'Business card' },
      { key: 'shop_settings', label: 'Shop settings' },
    ],
  },
  {
    title: 'Sales and operations',
    features: [
      { key: 'sales', label: 'Sales (point of sale)' },
      { key: 'invoices', label: 'Invoices' },
      { key: 'warehouse', label: 'Warehouse and stock' },
      { key: 'suppliers', label: 'Suppliers' },
      { key: 'expenses', label: 'Expenses' },
      { key: 'employees', label: 'Employees' },
      { key: 'reports', label: 'Reports' },
    ],
  },
];

const TOTAL_FEATURES = FEATURE_GROUPS.reduce((sum, g) => sum + g.features.length, 0);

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

  const load = useCallback(() => {
    setError('');
    return getPackage()
      .then(setInfo)
      .catch((err) => setError(parseApiError(err).message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={load}>Retry</button>}>{error}</Alert>;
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

  const canUpgrade = info.package === 'gold' && can(['package_buy']);

  return (
    <div className="pkg-wrap">
      <div className="pkg-grid">
        {PACKAGES.map(({ key, label, blurb, note }) => {
          const mine = info.package === key;
          const included = new Set(info.packages[key] || []);
          const price = priceLabel(info.pricing?.[key]);
          const includedCount = FEATURE_GROUPS.reduce((n, g) => n + g.features.filter((f) => included.has(f.key)).length, 0);
          return (
            <section key={key} className={`card pkg-card${mine ? ' pkg-card-mine' : ''}`} aria-label={`${label} package`}>
              <div className="card-body d-flex flex-column">
                <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                  <h2 className="h5 mb-0">{label}</h2>
                  {mine && <span className="badge text-bg-primary">My package</span>}
                </div>
                <p className="small text-secondary mb-3">{blurb}</p>

                <div className="pkg-price">
                  <span className="pkg-price-main">
                    {price.main}
                    {price.sub && <span className="pkg-price-period"> {price.sub}</span>}
                  </span>
                  <span className="pkg-price-sub">{note}</span>
                </div>

                <p className="pkg-count">
                  <strong>{includedCount}</strong> of {TOTAL_FEATURES} features included
                </p>

                {FEATURE_GROUPS.map((group) => (
                  <div key={group.title} className="pkg-group">
                    <h3 className="pkg-group-title">{group.title}</h3>
                    <ul className="list-unstyled mb-0">
                      {group.features.map(({ key: featureKey, label: featureLabel }) => {
                        const on = included.has(featureKey);
                        return (
                          <li key={featureKey} className={`pkg-feature${on ? '' : ' pkg-feature-off'}`}>
                            {on ? <CircleCheck size={17} className="text-success flex-shrink-0" aria-hidden="true" /> : <Lock size={17} className="flex-shrink-0" aria-hidden="true" />}
                            <span>{featureLabel}</span>
                            <span className="visually-hidden">{on ? ' included' : ' not included'}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}

                <div className="pkg-action">
                  {mine ? (
                    <button type="button" className="btn btn-outline-primary w-100" disabled>
                      Current package
                    </button>
                  ) : key === 'double_gold' ? (
                    canUpgrade ? (
                      <button type="button" className="btn btn-primary w-100" onClick={() => setActivationOpen(true)}>
                        Upgrade to Double Gold
                      </button>
                    ) : (
                      <button type="button" className="btn btn-outline-secondary w-100" disabled>
                        Ask your administrator to upgrade
                      </button>
                    )
                  ) : (
                    <button type="button" className="btn btn-outline-secondary w-100" disabled>
                      Included in your package
                    </button>
                  )}
                </div>
              </div>
            </section>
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
