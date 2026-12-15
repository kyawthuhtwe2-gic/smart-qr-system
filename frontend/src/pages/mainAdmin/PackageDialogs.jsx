import { useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { assignPackage, fetchPackageHistory, renewPackage, updatePackageExpiry } from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import Alert from '../../components/common/Alert';
import FormDialog from '../../components/common/FormDialog';
import FormField from '../../components/forms/FormField';
import PageHeader from '../../components/common/PageHeader';
import { LoadingBlock } from '../../components/common/Spinner';

export const LABELS = { gold: 'Gold', double_gold: 'Double Gold' };

export const fmt = (iso) => (iso ? new Date(iso).toLocaleString() : 'Never');
const toIso = (dateStr) => new Date(`${dateStr}T23:59:59`).toISOString();

export function StatusPill({ shop }) {
  if (shop.package_status === 'suspended') {
    return <span className="app-badge app-badge-muted">Suspended</span>;
  }
  if (shop.is_expired) {
    return <span className="app-badge app-badge-muted">Expired</span>;
  }
  return <span className="app-badge app-badge-success">Active</span>;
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
    <FormDialog title={`${title}: ${shop.name}`} submitLabel={mode === 'renew' ? 'Renew' : 'Save'} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      {mode === 'package' ? (
        <FormField label="Package" name="package" as="select" value={packageKey} onChange={(e) => setPackageKey(e.target.value)} errors={errors} help="Downgrading to Gold removes access to Double Gold features immediately.">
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

export function PackageHistoryPage({ shop, onBack }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchPackageHistory(shop.id)
      .then((result) => active && setRows(result))
      .catch((e) => active && setError(parseApiError(e).message));
    return () => {
      active = false;
    };
  }, [shop.id, attempt]);

  return (
    <div>
      <PageHeader
        title={`Package history: ${shop.name}`}
        subtitle="Review package, status, and expiration changes."
        actions={
          <button type="button" className="btn btn-outline-secondary btn-ic" onClick={onBack}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to shops
          </button>
        }
      />
      {error && (
        <Alert action={<button type="button" className="btn btn-sm btn-outline-danger btn-ic" onClick={() => { setError(''); setRows(null); setAttempt((value) => value + 1); }}><RefreshCw size={15} aria-hidden="true" />Retry</button>}>
          {error}
        </Alert>
      )}
      <div className="card">
        {!rows && !error ? (
          <LoadingBlock />
        ) : rows && (
          <div className="table-responsive">
            <table className="table app-table align-middle mb-0">
              <thead><tr><th>When</th><th>Action</th><th>Package</th><th>Status</th><th>Expires</th></tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan="5" className="text-secondary text-center py-3">No changes recorded.</td></tr>}
                {rows.map((h) => (
                  <tr key={h.id}>
                    <td>{fmt(h.created_at)}</td>
                    <td className="text-capitalize">{h.action.replace('_', ' ')}</td>
                    <td>{LABELS[h.from_package] || '-'} &rarr; {LABELS[h.to_package] || '-'}</td>
                    <td>{h.from_status} &rarr; {h.to_status}</td>
                    <td>{fmt(h.from_expires_at)} &rarr; {fmt(h.to_expires_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
