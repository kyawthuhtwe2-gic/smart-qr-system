import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarClock, CircleCheck, CirclePause, CircleX, Clock, Crown, Gem, History as HistoryIcon, PackageCheck, RefreshCw, Mail, Store, TrendingDown, TrendingUp } from 'lucide-react';
import { assignPackage, fetchPackageHistory, renewPackage, updatePackageExpiry } from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import Alert from '../../components/common/Alert';
import FormDialog from '../../components/common/FormDialog';
import FormField from '../../components/forms/FormField';
import EmptyState from '../../components/common/EmptyState';
import { LoadingBlock } from '../../components/common/Spinner';
import Pagination from '../../components/common/Pagination';

export const LABELS = { silver: 'Silver', gold: 'Gold' };

export const fmt = (iso) => (iso ? new Date(iso).toLocaleString() : 'Never');
const toIso = (dateStr) => new Date(`${dateStr}T23:59:59`).toISOString();
const packageStatusMeta = (shop) => {
  const expiresAt = shop.package_expires_at ? Date.parse(shop.package_expires_at) : NaN;
  const now = Date.now();
  return shop.is_expired
    ? { className: 'app-badge-danger', text: 'Expired', icon: CircleX }
    : shop.package_status === 'suspended'
      ? { className: 'app-badge-danger', text: 'Suspended', icon: CircleX }
      : Number.isFinite(expiresAt) && expiresAt >= now && expiresAt <= now + 7 * 86400000
        ? { className: 'app-badge-warning', text: 'Expiring soon', icon: Clock }
        : { className: 'app-badge-success', text: 'Active', icon: CircleCheck };
};

/** Package warning pill, matching the warning badge shown in the accounts table. */
export function StatusPill({ shop, onClick }) {
  const warning = packageStatusMeta(shop);
  const Icon = warning.icon;

  if (onClick) {
    const suspended = shop.package_status === 'suspended';
    return <button type="button" className={`app-badge ${warning.className}`} onClick={onClick} title={suspended ? 'Click to activate package' : 'Click to suspend package'} aria-pressed={!suspended}>{warning.text}</button>;
  }
  return <span className={`app-badge ${warning.className}`}><Icon size={14} aria-hidden="true" />{warning.text}</span>;
}

/** Package, expiry date (set or renew) in one dialog. mode: 'package' | 'expiry' | 'renew'. */
export function PackageDialog({ mode, shop, onClose, onSaved }) {
  const toast = useToast();
  const [packageKey, setPackageKey] = useState(shop.package_key);
  const [date, setDate] = useState(mode === 'expiry' ? shop.package_expires_at?.slice(0, 10) || '' : '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setErrors({});
    try {
      if (mode === 'package') {
        await assignPackage(shop.id, packageKey);
        toast.success(`${shop.name} is now ${LABELS[packageKey]}.`);
      } else if (mode === 'expiry') {
        await updatePackageExpiry(shop.id, date ? toIso(date) : null);
        toast.success('Expiration date updated.');
      } else {
        await renewPackage(shop.id, date ? toIso(date) : '');
        toast.success('Package renewed.');
      }
      onSaved();
    } catch (err) {
      const parsed = parseApiError(err);
      setError(parsed.message);
      setErrors({ ...parsed.errors, date: parsed.errors.expires_at, package: parsed.errors.package_key });
    } finally {
      setSubmitting(false);
    }
  };

  const title = { package: 'Change package', expiry: 'Update expiration date', renew: 'Renew package' }[mode];

  return (
    <FormDialog title={title} submitLabel={mode === 'renew' ? 'Renew' : 'Save'} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <div className="d-flex align-items-center justify-content-between gap-3 rounded-3 border px-3 py-2 mb-3 bg-body-tertiary">
        <span className="d-inline-flex align-items-center gap-2 text-secondary small">
          <Store size={16} aria-hidden="true" />
          Shop
        </span>
        <span className="fw-semibold text-break text-end">{shop.name}</span>
      </div>
      {mode === 'package' ? (
        <FormField label="Package" name="package" as="select" value={packageKey} onChange={(e) => setPackageKey(e.target.value)} errors={errors} help="Downgrading to Silver removes access to Gold features immediately.">
          {Object.keys(LABELS).map((key) => (
            <option key={key} value={key}>{LABELS[key]}</option>
          ))}
        </FormField>
      ) : (
        <FormField
          label={mode === 'renew' ? 'Renew until' : 'Expiration date'}
          name="date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          errors={errors}
          help={mode === 'renew' ? 'Must be in the future. The package is set back to active.' : 'Leave empty for no expiration.'}
          required={mode === 'renew'}
        />
      )}
    </FormDialog>
  );
}

const ACTIONS = {
  upgraded: { label: 'Upgraded', icon: TrendingUp, badge: 'app-badge-success' },
  downgraded: { label: 'Downgraded', icon: TrendingDown, badge: 'app-badge-warning' },
  assigned: { label: 'Package assigned', icon: PackageCheck, badge: 'app-badge-primary' },
  renewed: { label: 'Renewed', icon: RefreshCw, badge: 'app-badge-success' },
  expiry_updated: { label: 'Expiry updated', icon: CalendarClock, badge: 'app-badge-primary' },
  suspended: { label: 'Suspended', icon: CirclePause, badge: 'app-badge-danger' },
  activated: { label: 'Activated', icon: CircleCheck, badge: 'app-badge-success' },
};

const fmtDay = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : 'Never');
const fmtWhen = (iso) => new Date(iso).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const cap = (v) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : '-');
const HISTORY_PAGE_SIZE = Number.parseInt(import.meta.env.VITE_PACKAGE_HISTORY_PAGE_SIZE, 10) || 10;

/** "From → To" for one field; shows a plain value when nothing changed. */
function Change({ from, to }) {
  if (from === to) {
    return <span className="text-secondary">{to}</span>;
  }
  return (
    <span className="d-inline-flex align-items-center flex-wrap gap-1">
      <span className="text-secondary">{from}</span>
      <ArrowRight size={14} className="text-secondary" aria-hidden="true" />
      <strong>{to}</strong>
    </span>
  );
}

export function PackageHistoryPage({ shop, onBack }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    fetchPackageHistory(shop.id)
      .then((result) => active && setRows(result))
      .catch((e) => active && setError(parseApiError(e).message));
    return () => {
      active = false;
    };
  }, [shop.id, attempt]);

  const lastPage = Math.max(1, Math.ceil((rows?.length || 0) / HISTORY_PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);
  const pageRows = rows?.slice((currentPage - 1) * HISTORY_PAGE_SIZE, currentPage * HISTORY_PAGE_SIZE) || [];
  const pageMeta = rows ? { current_page: currentPage, last_page: lastPage, total: rows.length } : null;

  return (
    <div>
      <button type="button" className="back-link" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" />
        Back to accounts
      </button>
      <header className="ph-head">
        <div className="ph-head-main">
          <div className="ph-head-body">
            <h1 className="page-title mb-1">Package history</h1>
            <p className="ph-head-description">Review package updates and status changes for this shop.</p>
          </div>
        </div>
        <div className="ph-head-meta">
          <span className="ph-head-chip">
            <Store size={14} aria-hidden="true" />
            {shop.name}
          </span>
          {shop.package_key && (
            <span className={`app-badge d-inline-flex align-items-center gap-1 ${shop.package_key === 'gold' ? 'app-badge-primary' : 'app-badge-warning'}`}>
              {shop.package_key === 'gold' ? <Crown size={14} aria-hidden="true" /> : <Gem size={14} aria-hidden="true" />}
              Current plan: {LABELS[shop.package_key]}
            </span>
          )}
          {shop.admin_email && (
            <span className="ph-head-chip">
              <Mail size={14} aria-hidden="true" />
              {shop.admin_email}
            </span>
          )}
        </div>
      </header>
      {error && (
        <Alert action={<button type="button" className="btn btn-sm btn-outline-danger btn-ic" onClick={() => { setError(''); setRows(null); setAttempt((value) => value + 1); }}><RefreshCw size={15} aria-hidden="true" />Retry</button>}>
          {error}
        </Alert>
      )}
      <div className="card dash-card">
        <div className="card-header dash-card-head">
          <span className="dash-card-icon">
            <HistoryIcon size={18} aria-hidden="true" />
          </span>
          <h2 className="dash-card-title">Changes</h2>
          {rows && <span className="text-secondary small ms-auto">{rows.length} {rows.length === 1 ? 'change' : 'changes'}</span>}
        </div>
        {!rows && !error ? (
          <LoadingBlock />
        ) : rows && rows.length === 0 ? (
          <EmptyState icon={HistoryIcon} title="No changes yet">
            Package changes for this shop will be listed here.
          </EmptyState>
        ) : (
          rows && (
            <div className="table-responsive">
              <table className="table app-table responsive-table align-middle mb-0">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Action</th>
                    <th>Package</th>
                    <th>Status</th>
                    <th>Expires</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((h) => {
                    const meta = ACTIONS[h.action] || { label: cap(h.action.replace('_', ' ')), icon: HistoryIcon, badge: 'app-badge-muted' };
                    const Icon = meta.icon;
                    return (
                      <tr key={h.id}>
                        <td data-label="When" className="text-nowrap">{fmtWhen(h.created_at)}</td>
                        <td data-label="Action">
                          <span className={`app-badge ${meta.badge}`}>
                            <Icon size={14} aria-hidden="true" />
                            {meta.label}
                          </span>
                        </td>
                        <td data-label="Package"><Change from={LABELS[h.from_package] || '-'} to={LABELS[h.to_package] || '-'} /></td>
                        <td data-label="Status"><Change from={cap(h.from_status)} to={cap(h.to_status)} /></td>
                        <td data-label="Expires" className="text-nowrap"><Change from={fmtDay(h.from_expires_at)} to={fmtDay(h.to_expires_at)} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
      <Pagination meta={pageMeta} onPage={setPage} />
    </div>
  );
}
