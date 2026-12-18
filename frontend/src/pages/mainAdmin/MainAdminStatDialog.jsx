import { useEffect, useId, useState } from 'react';
import { CircleCheck, CircleX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { listShopAdmins } from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import Alert from '../../components/common/Alert';
import { LoadingBlock } from '../../components/common/Spinner';
import { StatusPill } from './ShopPackage';

const CARD_DETAILS = {
  total_shops: { title: 'Total accounts', filter: () => true },
  active_shops: { title: 'Active accounts', filter: (shop) => shop.is_active },
  inactive_shops: { title: 'Inactive accounts', filter: (shop) => !shop.is_active },
  silver_shops: { title: 'Silver accounts', filter: (shop) => shop.package_key === 'silver' },
  gold_shops: { title: 'Gold accounts', filter: (shop) => shop.package_key === 'gold' },
  package_alerts: { filter: (shop, expiringDays) => getWarnings(shop, expiringDays).length > 0 },
  expired_accounts: { filter: (shop) => shop.is_expired },
  suspended_accounts: { filter: (shop) => shop.package_status === 'suspended' },
};

const getWarnings = (shop, expiringDays = 7) => {
  const warnings = [];
  if (shop.is_expired) warnings.push({ label: 'Expired', tone: 'danger' });
  if (shop.package_status === 'suspended') warnings.push({ label: 'Suspended', tone: 'muted' });

  const expiresAt = shop.package_expires_at ? Date.parse(shop.package_expires_at) : NaN;
  const now = Date.now();
  if (Number.isFinite(expiresAt) && expiresAt >= now && expiresAt <= now + expiringDays * 86400000) {
    warnings.push({ label: 'Expiring soon', tone: 'warning' });
  }
  return warnings;
};

function uniqueShops(admins) {
  const shops = new Map();
  admins.forEach((admin) => {
    if (admin.shop && !shops.has(admin.shop.id)) {
      shops.set(admin.shop.id, { ...admin.shop, admin_email: admin.email });
    }
  });
  return Array.from(shops.values());
}

const formatDate = (value) => (value ? new Date(value).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) : 'Never');

export default function MainAdminStatDialog({ stat, expiringDays, onClose }) {
  const isAlerts = stat.key === 'package_alerts';
  const showAccountStatus = ['total_shops', 'active_shops', 'inactive_shops'].includes(stat.key);
  const titleId = useId();
  const [state, setState] = useState({ loading: true, error: '', shops: [] });
  const details = CARD_DETAILS[stat.key];
  const Icon = stat.icon;

  useEffect(() => {
    let active = true;
    listShopAdmins()
      .then((admins) => {
        if (active) setState({ loading: false, error: '', shops: uniqueShops(admins) });
      })
      .catch((error) => {
        if (active) setState({ loading: false, error: parseApiError(error).message, shops: [] });
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [onClose]);

  const shops = state.shops.filter((shop) => details.filter(shop, expiringDays));
  const alertCount = shops.reduce((total, shop) => total + getWarnings(shop, expiringDays).length, 0);

  return (
    <>
      <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby={titleId} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
        <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5 card-title-ic" id={titleId}>
                {Icon && <Icon size={19} className="text-primary" aria-hidden="true" />}
                {stat.label}
              </h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body p-0">
              {state.error && <Alert>{state.error}</Alert>}
              {state.loading && <LoadingBlock />}
              {!state.loading && !state.error && shops.length === 0 && (
                <div className="text-center text-secondary py-5">No accounts to show.</div>
              )}
              {!state.loading && !state.error && shops.length > 0 && (
                <div className="table-responsive">
                  <table className="table app-table align-middle mb-0">
                    <thead>
                      <tr>
                        <th className="st-no">No</th>
                        <th>Account</th>
                        <th>Admin</th>
                        {showAccountStatus && <th>Account status</th>}
                        <th>{showAccountStatus ? 'Package status' : 'Status'}</th>
                        <th>Expires</th>
                        {isAlerts && <th>Warning</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {shops.map((shop, index) => (
                        <tr key={shop.id}>
                          <td className="text-secondary">{index + 1}</td>
                          <td className="fw-semibold">{shop.name}</td>
                          <td>{shop.admin_email || '-'}</td>
                          {showAccountStatus && (
                            <td>
                              <span className={`app-badge ${shop.is_active ? 'app-badge-success' : 'app-badge-muted'}`}>
                                {shop.is_active ? <CircleCheck size={14} aria-hidden="true" /> : <CircleX size={14} aria-hidden="true" />}
                                {shop.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                          )}
                          <td><StatusPill shop={shop} /></td>
                          <td>{formatDate(shop.package_expires_at)}</td>
                          {isAlerts && (
                            <td>
                              <div className="d-flex flex-wrap gap-1">
                                {getWarnings(shop, expiringDays).map(({ label, tone }) => (
                                  <span key={label} className={`app-badge app-badge-${tone}`}>{label}</span>
                                ))}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="modal-footer justify-content-between">
              <span className="text-secondary small">
                {state.loading || state.error ? '' : isAlerts ? `${alertCount} alerts across ${shops.length} accounts` : `${shops.length} accounts`}
              </span>
              <Link to="/main-admin/shops" className="btn btn-primary btn-ic" onClick={onClose}>
                View all accounts
              </Link>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}
