import { useEffect, useState } from 'react';
import { createEmployee, getEmployee, updateEmployee } from '../../../api/employees';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import CheckField from '../../../components/forms/CheckField';
import FormField from '../../../components/forms/FormField';
import { PERMISSION_OPTIONS } from '../../../utils/permissions';

const EMPTY = { name: '', permissions: ['sales', 'sales_history'], phone: '', email: '', password: '', notes: '', is_active: true };

/** Add (no `id`) or edit employee dialog. */
export default function EmployeeForm({ id = null, onClose, onSaved }) {
  const editing = Boolean(id);
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(editing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  // The Email of an existing employee; a password is only required when one is first set.
  const [hasLogin, setHasLogin] = useState(false);

  useEffect(() => {
    if (!editing) {
      return undefined;
    }
    let active = true;
    getEmployee(id)
      .then((w) => {
        if (active) {
          setForm({ name: w.name, permissions: w.permissions || [], phone: w.phone || '', email: w.email || '', password: '', notes: w.notes || '', is_active: w.is_active });
          setHasLogin(Boolean(w.email));
        }
      })
      .catch((err) => active && setError(parseApiError(err).message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [editing, id]);

  const handleChange = (e) => {
    const { name, type, checked, value } = e.target;
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value });
  };

  const togglePermission = (key) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key) ? prev.permissions.filter((p) => p !== key) : [...prev.permissions, key],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setErrors({});
    try {
      const payload = { ...form };
      if (!payload.password) {
        delete payload.password;
      }
      await (editing ? updateEmployee(id, payload) : createEmployee(payload));
      toast.success(editing ? 'Employee updated.' : 'Employee added.');
      onSaved();
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.errors);
      setError(Object.keys(parsed.errors).length > 0 ? '' : parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDialog title={editing ? 'Edit employee' : 'Add employee'} loading={loading} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <FormField label="Name" name="name" value={form.name} onChange={handleChange} errors={errors} required />
      <fieldset className="mb-3">
        <legend className="form-label fs-6">Permissions</legend>
        <div className="row g-2">
          {PERMISSION_OPTIONS.map(({ key, label, help }) => (
            <div key={key} className="col-sm-6">
              <div className="form-check">
                <input id={`permission-${key}`} type="checkbox" className="form-check-input" checked={form.permissions.includes(key)} onChange={() => togglePermission(key)} />
                <label htmlFor={`permission-${key}`} className="form-check-label">{label}</label>
                {help && <div className="form-text mt-0">{help}</div>}
              </div>
            </div>
          ))}
        </div>
        {(errors.permissions || errors['permissions.0']) && <div className="text-danger small mt-1">{(errors.permissions || errors['permissions.0'])[0]}</div>}
        <div className="form-text">Employees without Reports only see their own sales.</div>
      </fieldset>
      <FormField label="Email" name="email" type="email" value={form.email} onChange={handleChange} errors={errors} required={!editing} autoComplete="off" />
      <FormField
        label={editing && hasLogin ? 'New password' : 'Password'}
        name="password"
        type="password"
        value={form.password}
        onChange={handleChange}
        errors={errors}
        required={!editing || !hasLogin}
        autoComplete="new-password"
        placeholder={editing && hasLogin ? 'Leave blank to keep the current password' : 'At least 8 characters'}
      />
      <FormField label="Phone" name="phone" value={form.phone} onChange={handleChange} errors={errors} />
      <FormField as="textarea" label="Notes" name="notes" rows="3" value={form.notes} onChange={handleChange} errors={errors} />
      <CheckField label="Active" name="is_active" checked={form.is_active} onChange={handleChange} />
    </FormDialog>
  );
}
