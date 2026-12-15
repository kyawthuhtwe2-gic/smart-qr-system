import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react';
import {
  createShopAdmin,
  deleteShopAdmin,
  listShopAdmins,
  resetShopAdminPassword,
  setShopAdminActive,
  updateShopAdminEmail,
} from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import useDebounce from '../../hooks/useDebounce';
import Alert from '../../components/common/Alert';
import PageHeader from '../../components/common/PageHeader';
import FormField from '../../components/forms/FormField';
import { LoadingBlock } from '../../components/common/Spinner';

const PACKAGE_LABELS = { gold: 'Gold', double_gold: 'Double Gold' };

function CreateForm({ onCreated }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setErrors({});
    try {
      await createShopAdmin(form);
      setForm({ email: '', password: '' });
      onCreated();
    } catch (err) {
      const parsed = parseApiError(err);
      setError(parsed.message);
      setErrors(parsed.errors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="card mb-4">
      <div className="card-body">
        <h2 className="h6 fw-bold mb-3">Create Shop Admin</h2>
        {error && <Alert>{error}</Alert>}
        <div className="row">
          <div className="col-md-5">
            <FormField label="Email" name="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} errors={errors} autoComplete="off" required />
          </div>
          <div className="col-md-5">
            <FormField label="Password" name="password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} errors={errors} autoComplete="new-password" help="At least 8 characters." required />
          </div>
          <div className="col-md-2 d-flex align-items-end mb-3">
            <button type="submit" className="btn btn-primary btn-ic w-100" disabled={submitting}>
              <Plus size={17} aria-hidden="true" /> {submitting ? 'Creating...' : 'Create'}
            </button>
          </div>
        </div>
        <small className="text-secondary">A shop is created automatically with the Gold package.</small>
      </div>
    </form>
  );
}

export default function ShopAdmins() {
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 300);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    return listShopAdmins(debounced)
      .then((data) => {
        setRows(data);
        setError('');
      })
      .catch((err) => setError(parseApiError(err).message));
  }, [debounced]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action) => {
    try {
      await action();
      await load();
    } catch (err) {
      setError(parseApiError(err).message);
    }
  };

  const editEmail = (row) => {
    const email = window.prompt('New email', row.email);
    if (email && email !== row.email) {
      run(() => updateShopAdminEmail(row.id, email));
    }
  };

  const resetPassword = (row) => {
    const password = window.prompt(`New password for ${row.email} (min 8 characters). All their sessions will be signed out.`);
    if (password) {
      run(() => resetShopAdminPassword(row.id, password));
    }
  };

  const toggle = (row) => {
    const verb = row.is_active ? 'Deactivate' : 'Activate';
    if (window.confirm(`${verb} ${row.email}?${row.is_active ? ' They will be signed out and cannot log in.' : ''}`)) {
      run(() => setShopAdminActive(row.id, !row.is_active));
    }
  };

  const remove = (row) => {
    if (window.confirm(`Permanently delete ${row.email} and their shop? This cannot be undone.`)) {
      run(() => deleteShopAdmin(row.id));
    }
  };

  return (
    <div>
      <PageHeader title="Shop Admins" subtitle="Create and manage Shop Admin accounts." />
      <CreateForm onCreated={load} />
      {error && <Alert>{error}</Alert>}
      <div className="input-group mb-3" style={{ maxWidth: 360 }}>
        <span className="input-group-text"><Search size={16} aria-hidden="true" /></span>
        <input type="search" className="form-control" placeholder="Search email or shop" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search shop admins" />
      </div>
      {!rows && !error && <LoadingBlock />}
      {rows && (
        <div className="card"><div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr><th>Email</th><th>Shop</th><th>Package</th><th>Status</th><th className="text-end">Actions</th></tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan="5" className="text-center text-secondary py-4">No shop admins found.</td></tr>}
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.email}</td>
                  <td>{row.shop?.name || '-'}</td>
                  <td>{PACKAGE_LABELS[row.shop?.package_key] || '-'}</td>
                  <td><span className={`badge ${row.is_active ? 'text-bg-success' : 'text-bg-secondary'}`}>{row.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td className="text-end text-nowrap">
                    <button type="button" className="btn btn-sm btn-outline-secondary me-1" title="Edit email" aria-label={`Edit email of ${row.email}`} onClick={() => editEmail(row)}><Pencil size={15} /></button>
                    <button type="button" className="btn btn-sm btn-outline-secondary me-1" title="Reset password" aria-label={`Reset password of ${row.email}`} onClick={() => resetPassword(row)}><KeyRound size={15} /></button>
                    <button type="button" className="btn btn-sm btn-outline-secondary me-1" title={row.is_active ? 'Deactivate' : 'Activate'} aria-label={`${row.is_active ? 'Deactivate' : 'Activate'} ${row.email}`} onClick={() => toggle(row)}><Power size={15} /></button>
                    <button type="button" className="btn btn-sm btn-outline-danger" title="Delete" aria-label={`Delete ${row.email}`} onClick={() => remove(row)}><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></div>
      )}
    </div>
  );
}
