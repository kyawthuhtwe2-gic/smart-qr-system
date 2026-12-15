import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, CircleCheck, Gem, KeyRound, Pencil, Plus, Store, Trash2 } from 'lucide-react';
import {
  createShopAdmin,
  deleteShopAdmin,
  listShopAdmins,
  resetShopAdminPassword,
  setShopAdminActive,
  updateShopAdminEmail,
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
import StatusBadge from '../../components/common/StatusBadge';
import FormField from '../../components/forms/FormField';
import { LoadingBlock } from '../../components/common/Spinner';

const PACKAGE_LABELS = { gold: 'Gold', double_gold: 'Double Gold' };
const DEFAULT_SORT = 'newest';
const FILTERS = [
  { key: 'search', label: 'Search', type: 'text', pinned: true, placeholder: 'Search email or shop' },
  {
    key: 'status',
    label: 'Status',
    icon: CircleCheck,
    type: 'select',
    options: [
      { value: '', label: 'All statuses' },
      { value: '1', label: 'Active' },
      { value: '0', label: 'Inactive' },
    ],
  },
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
    key: 'sort',
    label: 'Sort',
    icon: ArrowUpDown,
    type: 'select',
    empty: DEFAULT_SORT,
    options: [
      { value: 'newest', label: 'Newest first' },
      { value: 'oldest', label: 'Oldest first' },
      { value: 'email:asc', label: 'Email A–Z' },
      { value: 'email:desc', label: 'Email Z–A' },
    ],
  },
];

const SORTERS = {
  newest: (a, b) => b.id - a.id,
  oldest: (a, b) => a.id - b.id,
  'email:asc': (a, b) => a.email.localeCompare(b.email),
  'email:desc': (b, a) => a.email.localeCompare(b.email),
};

/**
 * One dialog for the three form actions.
 * mode: 'create' | 'email' | 'password'. `row` is the account being edited.
 */
function AccountDialog({ mode, row, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ email: mode === 'email' ? row.email : '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setErrors({});
    try {
      if (mode === 'create') {
        await createShopAdmin({ email: form.email, password: form.password });
        toast.success('Shop admin created.');
      } else if (mode === 'email') {
        await updateShopAdminEmail(row.id, form.email);
        toast.success('Email updated.');
      } else {
        await resetShopAdminPassword(row.id, form.password);
        toast.success('Password reset. The admin was signed out everywhere.');
      }
      onSaved();
    } catch (err) {
      const parsed = parseApiError(err);
      setError(parsed.message);
      setErrors(parsed.errors);
    } finally {
      setSubmitting(false);
    }
  };

  const title = { create: 'Add shop admin', email: 'Edit email', password: 'Reset password' }[mode];

  return (
    <FormDialog title={title} submitLabel={mode === 'create' ? 'Create' : 'Save'} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      {mode !== 'password' && (
        <FormField label="Email" name="email" type="email" value={form.email} onChange={handleChange} errors={errors} maxLength={255} autoComplete="off" required />
      )}
      {mode !== 'email' && (
        <FormField
          label={mode === 'password' ? 'New password' : 'Password'}
          name="password"
          type="password"
          value={form.password}
          onChange={handleChange}
          errors={errors}
          autoComplete="new-password"
          help={mode === 'password' ? `Sets a new password for ${row.email} and signs them out everywhere. At least 8 characters.` : 'At least 8 characters. A shop is created automatically with the Gold package.'}
          required
        />
      )}
    </FormDialog>
  );
}

export default function ShopAdmins() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [pkg, setPkg] = useState('');
  const [sort, setSort] = useState(DEFAULT_SORT);
  const debounced = useDebounce(search);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null); // { mode, row }
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const load = useCallback(async () => {
    try {
      setRows(await listShopAdmins(debounced.trim()));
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

  const toggleActive = async (row) => {
    try {
      await setShopAdminActive(row.id, !row.is_active);
      toast.success(`${row.email} is now ${row.is_active ? 'inactive' : 'active'}.`);
      await load();
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteShopAdmin(toDelete.id);
      toast.success(`${toDelete.email} deleted.`);
      setToDelete(null);
      await load();
    } catch (err) {
      setDeleteError(parseApiError(err).message);
    } finally {
      setDeleting(false);
    }
  };

  const visible = useMemo(
    () =>
      (rows || [])
        .filter((r) => status === '' || String(Number(r.is_active)) === status)
        .filter((r) => pkg === '' || r.shop?.package_key === pkg)
        .sort(SORTERS[sort]),
    [rows, status, pkg, sort],
  );
  const filtered = Boolean(debounced.trim() || status !== '' || pkg !== '');

  return (
    <div>
      <PageHeader
        title="Shop Admins"
        subtitle="Create and manage Shop Admin accounts. Each account gets its own shop."
        actions={
          <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog({ mode: 'create' })}>
            <Plus size={17} aria-hidden="true" />
            Add shop admin
          </button>
        }
      />

      <FilterBar
        filters={FILTERS}
        values={{ search, status, package: pkg, sort }}
        onChange={(key, v) => ({ search: setSearch, status: setStatus, package: setPkg, sort: setSort })[key](v)}
      />

      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={load}>Retry</button>}>{error}</Alert>}

      <div className="card">
        {!rows && !error ? (
          <LoadingBlock />
        ) : rows && visible.length === 0 ? (
          <EmptyState
            icon={Store}
            title={filtered ? 'No matching shop admins' : 'No shop admins yet'}
            action={
              !filtered && (
                <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog({ mode: 'create' })}>
                  <Plus size={16} aria-hidden="true" />
                  Add shop admin
                </button>
              )
            }
          >
            {filtered ? 'Try a different search or filter.' : 'Create the first Shop Admin to give a shop access.'}
          </EmptyState>
        ) : (
          rows && (
            <div className="table-responsive">
              <table className="table app-table responsive-table align-middle mb-0">
                <thead>
                  <tr>
                    <th className="col-no">No</th>
                    <th>Email</th>
                    <th>Shop</th>
                    <th>Package</th>
                    <th className="col-status">Status</th>
                    <th className="col-actions text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row, index) => (
                    <tr key={row.id}>
                      <td data-label="No">{index + 1}</td>
                      <td data-label="Email" className="fw-semibold">{row.email}</td>
                      <td data-label="Shop">{row.shop?.name || '-'}</td>
                      <td data-label="Package">{PACKAGE_LABELS[row.shop?.package_key] || '-'}</td>
                      <td data-label="Status">
                        <StatusBadge on={row.is_active} onClick={() => toggleActive(row)} />
                      </td>
                      <td data-label="" className="text-end text-nowrap cell-actions">
                        <div className="d-inline-flex gap-2">
                          <IconButton icon={Pencil} label={`Edit email of ${row.email}`} variant="outline-primary" onClick={() => setDialog({ mode: 'email', row })} />
                          <IconButton icon={KeyRound} label={`Reset password of ${row.email}`} variant="outline-secondary" onClick={() => setDialog({ mode: 'password', row })} />
                          <IconButton
                            icon={Trash2}
                            label={`Delete ${row.email}`}
                            variant="outline-danger"
                            onClick={() => {
                              setDeleteError('');
                              setToDelete(row);
                            }}
                          />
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

      {dialog && <AccountDialog mode={dialog.mode} row={dialog.row} onClose={closeDialog} onSaved={handleSaved} />}

      {toDelete && (
        <ConfirmModal title="Delete shop admin" confirmLabel="Delete" danger busy={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          Delete <strong>{toDelete.email}</strong> and their shop?
          <div className="text-secondary small mt-2">This cannot be undone. A shop with sales records cannot be deleted; deactivate the account instead.</div>
        </ConfirmModal>
      )}
    </div>
  );
}
