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
        <div className="table-responsive">
          <table className="table app-table responsive-table align-middle mb-0">
            <thead>
              <tr>
                <th className="col-no">No</th>
                <th>Package</th>
                <th>Description</th>
                <th>Accounts</th>
                <th>Features</th>
              </tr>
            </thead>
            <tbody>
              {PACKAGES.map(({ key, label, blurb, icon: Icon }, index) => {
                const accountCount = (info.shops || []).filter((shop) => shop.package_key === key).length;

                return (
                  <tr key={key}>
                    <td data-label="No">{index + 1}</td>
                    <td data-label="Package">
                      <span className="d-inline-flex align-items-center gap-2 fw-semibold">
                        <span className={`pkg-summary-icon pkg-summary-icon-${key}`}><Icon size={18} aria-hidden="true" /></span>
                        {label}
                      </span>
                    </td>
                    <td data-label="Description">{blurb}</td>
                    <td data-label="Accounts">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary btn-ic"
                        aria-label={`View ${label} accounts`}
                        onClick={() => setSelectedStat({ key: `${key}_shops`, label: `${label} accounts`, icon: Icon })}
                      >
                        <UsersRound size={15} aria-hidden="true" />
                        {accountCount} {accountCount === 1 ? 'account' : 'accounts'}
                      </button>
                    </td>
                    <td data-label="Features">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary btn-ic"
                        aria-label={`View ${label} package features`}
                        onClick={() => setSelectedPackage({ key, label, icon: Icon })}
                      >
                        <Info size={15} aria-hidden="true" />
                        View features
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      {selectedPackage && (
        <PackageFeaturesDialog selected={selectedPackage} included={includedForSelected} onClose={closeDetails} />
      )}
      {selectedStat && <MainAdminStatDialog stat={selectedStat} expiringDays={14} onClose={closeStat} />}
    </>
  );
}
