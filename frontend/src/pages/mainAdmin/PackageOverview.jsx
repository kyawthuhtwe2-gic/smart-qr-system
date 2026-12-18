import { useCallback, useEffect, useId, useState } from 'react';
import { CircleCheck, Crown, Gem, Info, Lock, RefreshCw, UsersRound } from 'lucide-react';
import { listPackages } from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import Alert from '../../components/common/Alert';
import { LoadingBlock } from '../../components/common/Spinner';
import MainAdminStatDialog from './MainAdminStatDialog';
import '../../styles/package.css';

const PACKAGES = [
  { key: 'silver', label: 'Silver', blurb: 'Digital menu with QR codes.', icon: Gem },
  { key: 'gold', label: 'Gold', blurb: 'Everything in Silver plus sales and business operations.', icon: Crown },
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
      { key: 'invoice_issue', label: 'Invoice issuance' },
      { key: 'warehouse', label: 'Warehouse and stock' },
      { key: 'suppliers', label: 'Suppliers' },
      { key: 'expenses', label: 'Expenses' },
      { key: 'employees', label: 'Employees' },
      { key: 'reports', label: 'Reports' },
      { key: 'sync', label: 'Data synchronization' },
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

function PackageFeaturesDialog({ selected, included, onClose }) {
  const titleId = useId();

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [onClose]);

  const Icon = selected.icon;

  return (
    <>
      <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby={titleId} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
        <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5 card-title-ic" id={titleId}>
                <Icon size={19} aria-hidden="true" />
                {selected.label} package features
              </h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body">
              <p className="pkg-count">
                <strong>{FEATURE_GROUPS.reduce((count, group) => count + group.features.filter((feature) => included.has(feature.key)).length, 0)}</strong> of {TOTAL_FEATURES} features included
              </p>
              <div className="pkg-feature-groups">
                {FEATURE_GROUPS.map((group) => (
                  <section key={group.title} className="pkg-group">
                    <h3 className="pkg-group-title">{group.title}</h3>
                    <ul className="list-unstyled mb-0">
                      {group.features.map(({ key, label }) => {
                        const on = included.has(key);
                        return (
                          <li key={key} className={`pkg-feature${on ? '' : ' pkg-feature-off'}`}>
                            {on ? <CircleCheck size={17} className="text-success flex-shrink-0" aria-hidden="true" /> : <Lock size={17} className="flex-shrink-0" aria-hidden="true" />}
                            <span>{label}</span>
                            <span className="visually-hidden">{on ? ' included' : ' not included'}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}

export default function PackageOverview() {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [selectedStat, setSelectedStat] = useState(null);
  const closeDetails = useCallback(() => setSelectedPackage(null), []);
  const closeStat = useCallback(() => setSelectedStat(null), []);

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

  const includedForSelected = new Set(info.packages[selectedPackage?.key] || []);

  return (
    <>
      <section className="card dash-card pkg-dashboard">
        <div className="card-header dash-card-head">
          <span className="dash-card-icon"><Gem size={18} aria-hidden="true" /></span>
          <h2 className="dash-card-title">Available packages</h2>
        </div>
        <div className="pkg-dashboard-grid">
          {PACKAGES.map(({ key, label, blurb, icon: Icon }) => {
            const included = new Set(info.packages[key] || []);
            const price = priceLabel(info.pricing?.[key]);
            const accountCount = (info.shops || []).filter((shop) => shop.package_key === key).length;
            const includedCount = FEATURE_GROUPS.reduce(
              (count, group) => count + group.features.filter((feature) => included.has(feature.key)).length,
              0,
            );

            return (
              <article key={key} className={`card pkg-card pkg-summary-card${key === 'gold' ? ' pkg-summary-gold' : ''}`}>
                <div className="card-body">
                  <div className="pkg-summary-heading">
                    <button
                      type="button"
                      className="pkg-summary-account-trigger"
                      aria-label={`View ${label} accounts`}
                      onClick={() => setSelectedStat({ key: `${key}_shops`, label: `${label} accounts`, icon: Icon })}
                    >
                      <span className={`pkg-summary-icon pkg-summary-icon-${key}`}><Icon size={20} aria-hidden="true" /></span>
                      <span className="min-w-0">
                        <span className="h5 mb-0 d-block">{label}</span>
                        <span className="small text-secondary pkg-summary-account-count">
                          <UsersRound size={14} aria-hidden="true" />
                          {accountCount} {accountCount === 1 ? 'account' : 'accounts'}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary btn-ic ms-auto"
                      aria-label={`View ${label} package features`}
                      title={`View ${label} package features`}
                      onClick={() => setSelectedPackage({ key, label, icon: Icon })}
                    >
                      <Info size={17} aria-hidden="true" />
                    </button>
                  </div>
                  <p className="small text-secondary mt-3 mb-2">{blurb}</p>
                  <div className="pkg-summary-meta">
                    <span className="pkg-summary-price">{price ? <>{price.main}{price.sub && <small> {price.sub}</small>}</> : 'Contact us'}</span>
                    <span className="pkg-count mb-0"><strong>{includedCount}</strong> of {TOTAL_FEATURES} features</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
      {selectedPackage && (
        <PackageFeaturesDialog selected={selectedPackage} included={includedForSelected} onClose={closeDetails} />
      )}
      {selectedStat && <MainAdminStatDialog stat={selectedStat} expiringDays={14} onClose={closeStat} />}
    </>
  );
}
