import { useCallback, useEffect, useState } from 'react';
import { CircleCheck, Lock, RefreshCw } from 'lucide-react';
import { listPackages } from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import Alert from '../../components/common/Alert';
import PageHeader from '../../components/common/PageHeader';
import { LoadingBlock } from '../../components/common/Spinner';
import '../../styles/package.css';

const PACKAGES = [
  { key: 'silver', label: 'Silver', blurb: 'Digital menu with QR codes.' },
  { key: 'gold', label: 'Gold', blurb: 'Everything in Silver plus sales, invoices, reports, warehouse, expenses and employees with per-employee permissions.' },
];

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

const TOTAL_FEATURES = FEATURE_GROUPS.reduce((sum, group) => sum + group.features.length, 0);

function priceLabel(pricing) {
  if (!pricing || pricing.amount === null || pricing.amount === undefined) {
    return null;
  }
  try {
    const main = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: pricing.currency,
      maximumFractionDigits: 2,
    }).format(pricing.amount);
    return { main, sub: pricing.period ? `per ${pricing.period}` : '' };
  } catch {
    return {
      main: `${pricing.amount} ${pricing.currency}`,
      sub: pricing.period ? `per ${pricing.period}` : '',
    };
  }
}

export default function MainAdminPackage() {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    return listPackages()
      .then(setInfo)
      .catch((err) => setError(parseApiError(err).message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <Alert action={<button type="button" className="btn btn-sm btn-outline-danger btn-ic" onClick={load}><RefreshCw size={15} aria-hidden="true" />Retry</button>}>
        {error}
      </Alert>
    );
  }
  if (!info) {
    return <LoadingBlock />;
  }

  return (
    <div className="pkg-wrap">
      <PageHeader title="Package" subtitle="Review Silver and Gold package features and assigned accounts." />
      <div className="pkg-grid">
        {PACKAGES.map(({ key, label, blurb }) => {
          const included = new Set(info.packages[key] || []);
          const price = priceLabel(info.pricing?.[key]);
          const accountCount = (info.shops || []).filter((shop) => shop.package_key === key).length;
          const includedCount = FEATURE_GROUPS.reduce(
            (count, group) => count + group.features.filter((feature) => included.has(feature.key)).length,
            0,
          );

          return (
            <section key={key} className={`card pkg-card${key === 'gold' ? '' : ''}`} aria-label={`${label} package`}>
              <div className="card-body d-flex flex-column">
                <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                  <h2 className="h5 mb-0">{label}</h2>
                  <span className="badge text-bg-secondary">{accountCount} {accountCount === 1 ? 'account' : 'accounts'}</span>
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
    </div>
  );
}
