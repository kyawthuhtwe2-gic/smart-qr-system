import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, CalendarClock, CircleCheck, Gem, History as HistoryIcon, PackageCheck, Pause, Play, RefreshCw } from 'lucide-react';
import {
  assignPackage,
  fetchPackageHistory,
  listPackages,
  renewPackage,
  setPackageStatus,
  updatePackageExpiry,
} from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import useDebounce from '../../hooks/useDebounce';
import Alert from '../../components/common/Alert';
import ConfirmModal from '../../components/common/ConfirmModal';
import EmptyState from '../../components/common/EmptyState';
import FilterBar from '../../components/common/FilterBar';
import FormDialog from '../../components/common/FormDialog';
import IconButton from '../../components/common/IconButton';
import PageHeader from '../../components/common/PageHeader';
import FormField from '../../components/forms/FormField';
import { LoadingBlock } from '../../components/common/Spinner';

const LABELS = { gold: 'Gold', double_gold: 'Double Gold' };
const DEFAULT_SORT = 'id:asc';
const FILTERS = [
  { key: 'search', label: 'Search', type: 'text', pinned: true, placeholder: 'Search shop or admin email' },
  {
    key: 'package',
    label: 'Package',
    icon: Gem,
    type: 'select',
    options: [
      { value: '', label: 'All packages' },
      { value: 'gold', label: 'Gold' },
      { value: 'double_gold', label: 'Double Gold' },
    ],
  },
  {
    key: 'status',
    label: 'Status',
    icon: CircleCheck,
    type: 'select',
    options: [
      { value: '', label: 'All statuses' },
      { value: 'active', label: 'Active' },
      { value: 'suspended', label: 'Suspended' },
      { value: 'expired', label: 'Expired' },
    ],
  },
  {
    key: 'sort',
    label: 'Sort',
    icon: ArrowUpDown,
    type: 'select',
    empty: DEFAULT_SORT,
    options: [
      { value: 'id:asc', label: 'Oldest first' },
      { value: 'id:desc', label: 'Newest first' },
      { value: 'name:asc', label: 'Shop A–Z' },
      { value: 'name:desc', label: 'Shop Z–A' },
      { value: 'expires:asc', label: 'Expiring soonest' },
    ],
  },
];

const packageState = (shop) => (shop.package_status === 'suspended' ? 'suspended' : shop.is_expired ? 'expired' : 'active');
const FAR = Number.MAX_SAFE_INTEGER;
const SORTERS = {
  'id:asc': (a, b) => a.id - b.id,
  'id:desc': (a, b) => b.id - a.id,
  'name:asc': (a, b) => a.name.localeCompare(b.name),
  'name:desc': (b, a) => a.name.localeCompare(b.name),
  'expires:asc': (a, b) => (a.package_expires_at ? Date.parse(a.package_expires_at) : FAR) - (b.package_expires_at ? Date.parse(b.package_expires_at) : FAR),
};

const fmt = (iso) => (iso ? new Date(iso).toLocaleString() : 'Never');
const toIso = (dateStr) => new Date(`${dateStr}T23:59:59`).toISOString();

function StatusPill({ shop }) {
  if (shop.package_status === 'suspended') {
    return <span className="app-badge app-badge-muted">Suspended</span>;
  }
  if (shop.is_expired) {
    return <span className="app-badge app-badge-muted">Expired</span>;
  }
  return <span className="app-badge app-badge-success">Active</span>;
}

/** Package, expiry date (set or renew) in one dialog. mode: 'package' | 'expiry' | 'renew'. */
function PackageDialog({ mode, shop, packages, onClose, onSaved }) {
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
          {Object.keys(packages).map((key) => (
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

function HistoryDialog({ shop, onClose }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPackageHistory(shop.id).then(setRows).catch((e) => setError(parseApiError(e).message));
  }, [shop.id]);

  return (
    <FormDialog title={`Package history: ${shop.name}`} size="xl" loading={!rows && !error} onSubmit={(e) => { e.preventDefault(); onClose(); }} onClose={onClose} submitLabel="Close" showSubmitIcon={false}>
      {error && <Alert>{error}</Alert>}
      {rows && (
        <div className="table-responsive">
          <table className="table app-table align-middle mb-0">
            <thead><tr><th>When</th><th>Action</th><th>Package</th><th>Status</th><th>Expires</th><th>By</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan="6" className="text-secondary text-center py-3">No changes recorded.</td></tr>}
              {rows.map((h) => (
                <tr key={h.id}>
                  <td>{fmt(h.created_at)}</td>
                  <td className="text-capitalize">{h.action.replace('_', ' ')}</td>
                  <td>{LABELS[h.from_package] || '-'} &rarr; {LABELS[h.to_package] || '-'}</td>
                  <td>{h.from_status} &rarr; {h.to_status}</td>
                  <td>{fmt(h.from_expires_at)} &rarr; {fmt(h.to_expires_at)}</td>
                  <td>{h.performed_by || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </FormDialog>
  );
}

export default function Packages() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [pkg, setPkg] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState(DEFAULT_SORT);
  const debounced = useDebounce(search);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null); // { mode: 'package'|'expiry'|'renew'|'history', shop }
  const [toToggle, setToToggle] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await listPackages(debounced.trim()));
      setError('');
    } catch (err) {
      setError(parseApiError(err).message);
    }
  }, [debounced]);

  useEffect(() => {
    load();
  }, [load]);

  const closeDialog = useCallback(() => setDialog(null), []);
  const handleSaved = () => {
    setDialog(null);
    load();
  };

  const confirmToggle = async () => {
    const suspend = toToggle.package_status !== 'suspended';
    setToggling(true);
    setToggleError('');
    try {
      await setPackageStatus(toToggle.id, suspend ? 'suspended' : 'active');
      toast.success(`Package ${suspend ? 'suspended' : 'activated'} for ${toToggle.name}.`);
      setToToggle(null);
      await load();
    } catch (err) {
      setToggleError(parseApiError(err).message);
    } finally {
      setToggling(false);
    }
  };

  const visible = useMemo(
    () =>
      (data?.shops || [])
        .filter((s) => pkg === '' || s.package_key === pkg)
        .filter((s) => status === '' || packageState(s) === status)
        .sort(SORTERS[sort]),
    [data, pkg, status, sort],
  );
  const filtered = Boolean(debounced.trim() || pkg !== '' || status !== '');
  const suspending = toToggle && toToggle.package_status !== 'suspended';

  return (
    <div>
      <PageHeader title="Packages" subtitle="Assign packages, expiry and status for each shop." />

      <FilterBar
        filters={FILTERS}
        values={{ search, package: pkg, status, sort }}
        onChange={(key, v) => ({ search: setSearch, package: setPkg, status: setStatus, sort: setSort })[key](v)}
      />

      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={load}>Retry</button>}>{error}</Alert>}

      <div className="card">
        {!data && !error ? (
          <LoadingBlock />
        ) : data && visible.length === 0 ? (
          <EmptyState icon={PackageCheck} title={filtered ? 'No matching shops' : 'No shops yet'}>
            {filtered ? 'Try a different search or filter.' : 'Shops appear here once you create a Shop Admin.'}
          </EmptyState>
        ) : (
          data && (
            <div className="table-responsive">
              <table className="table app-table responsive-table align-middle mb-0">
                <thead>
                  <tr>
                    <th className="col-no">No</th>
                    <th>Shop</th>
                    <th>Admin</th>
                    <th>Package</th>
                    <th className="col-status">Status</th>
                    <th>Expires</th>
                    <th className="col-actions text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((shop, index) => (
                    <tr key={shop.id}>
                      <td data-label="No">{index + 1}</td>
                      <td data-label="Shop" className="fw-semibold">{shop.name}</td>
                      <td data-label="Admin">{shop.admin_email || '-'}</td>
                      <td data-label="Package">{LABELS[shop.package_key] || '-'}</td>
                      <td data-label="Status"><StatusPill shop={shop} /></td>
                      <td data-label="Expires">{fmt(shop.package_expires_at)}</td>
                      <td data-label="" className="text-end text-nowrap cell-actions">
                        <div className="d-inline-flex gap-2">
                          <IconButton icon={PackageCheck} label={`Change package of ${shop.name}`} variant="outline-primary" onClick={() => setDialog({ mode: 'package', shop })} />
                          <IconButton icon={CalendarClock} label={`Update expiration of ${shop.name}`} variant="outline-secondary" onClick={() => setDialog({ mode: 'expiry', shop })} />
                          <IconButton icon={RefreshCw} label={`Renew ${shop.name}`} variant="outline-secondary" onClick={() => setDialog({ mode: 'renew', shop })} />
                          <IconButton
                            icon={shop.package_status === 'suspended' ? Play : Pause}
                            label={`${shop.package_status === 'suspended' ? 'Activate' : 'Suspend'} package of ${shop.name}`}
                            variant="outline-secondary"
                            onClick={() => {
                              setToggleError('');
                              setToToggle(shop);
                            }}
                          />
                          <IconButton icon={HistoryIcon} label={`History of ${shop.name}`} variant="outline-secondary" onClick={() => setDialog({ mode: 'history', shop })} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {dialog && dialog.mode === 'history' && <HistoryDialog shop={dialog.shop} onClose={closeDialog} />}
      {dialog && dialog.mode !== 'history' && data && <PackageDialog mode={dialog.mode} shop={dialog.shop} packages={data.packages} onClose={closeDialog} onSaved={handleSaved} />}

      {toToggle && (
        <ConfirmModal
          title={suspending ? 'Suspend package' : 'Activate package'}
          confirmLabel={suspending ? 'Suspend' : 'Activate'}
          danger={suspending}
          busy={toggling}
          error={toggleError}
          onConfirm={confirmToggle}
          onCancel={() => setToToggle(null)}
        >
          {suspending ? 'Suspend' : 'Activate'} the package of <strong>{toToggle.name}</strong>?
          {suspending && <div className="text-secondary small mt-2">Double Gold features stop working until it is activated again. Gold features stay available.</div>}
        </ConfirmModal>
      )}
    </div>
  );
}
