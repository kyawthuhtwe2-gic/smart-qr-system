import { useCallback, useEffect, useState } from 'react';
import { CircleCheck, Lock } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { parseApiError } from '../../../../api/client';
import { getPackage } from '../../../../api/settings';
import Alert from '../../../../components/common/Alert';
import ExpiryCountdown from '../../../../components/common/ExpiryCountdown';
import PageHeader from '../../../../components/common/PageHeader';
import { LoadingBlock } from '../../../../components/common/Spinner';
import '../../../../styles/package.css';

const PACKAGES = [
  { key: 'silver', label: 'Silver', blurb: 'Digital menu with QR codes.' },
  { key: 'gold', label: 'Gold', blurb: 'Everything in Silver plus sales, invoices, reports, warehouse, expenses and employees with per-employee permissions.' },
];

/** Price from the API (`pricing` in the package response). Null when no amount is configured, so no price block is shown. */
function priceLabel(pricing) {
  if (!pricing || pricing.amount === null || pricing.amount === undefined) {
    return null;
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
  const { expiresAt, packageLoaded } = useOutletContext();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');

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

  return (
    <div className="pkg-wrap">
      <PageHeader title="Package" subtitle="Review your current package and available plans." />
      <div className="pkg-grid">
        {PACKAGES.map(({ key, label, blurb }) => {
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

                {price && (
                  <div className="pkg-price">
                    <span className="pkg-price-main">
                      {price.main}
                      {price.sub && <span className="pkg-price-period"> {price.sub}</span>}
                    </span>
                  </div>
                )}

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
              </div>
            </section>
          );
        })}
      </div>
      {packageLoaded && (
        <div className="pkg-expiry mt-4">
          <ExpiryCountdown expiresAt={expiresAt} compact />
        </div>
      )}
    </div>
  );
}
