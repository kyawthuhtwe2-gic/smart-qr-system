import { useEffect, useState } from 'react';
import { createSupplier, getSupplier, updateSupplier } from '../../../api/warehouse';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import CheckField from '../../../components/forms/CheckField';
import FormField from '../../../components/forms/FormField';

const EMPTY = { name: '', contact_name: '', phone: '', email: '', address: '', notes: '', is_active: true };

/** Add (no `id`) or edit supplier dialog. */
export default function SupplierForm({ id = null, onClose, onSaved }) {
  const editing = Boolean(id);
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(editing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!editing) {
      return undefined;
    }
    let active = true;
    getSupplier(id)
      .then((s) => {
        if (active) {
          setForm({
            name: s.name,
            contact_name: s.contact_name || '',
            phone: s.phone || '',
            email: s.email || '',
            address: s.address || '',
            notes: s.notes || '',
            is_active: s.is_active,
          });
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setErrors({});
    try {
      await (editing ? updateSupplier(id, form) : createSupplier(form));
      toast.success(editing ? 'Supplier updated.' : 'Supplier created.');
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
    <FormDialog title={editing ? 'Edit supplier' : 'Add supplier'} loading={loading} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <FormField label="Supplier name" name="name" value={form.name} onChange={handleChange} errors={errors} required />
      <FormField label="Contact person" name="contact_name" value={form.contact_name} onChange={handleChange} errors={errors} />
      <FormField label="Phone" name="phone" value={form.phone} onChange={handleChange} errors={errors} />
      <FormField label="Email" name="email" type="email" value={form.email} onChange={handleChange} errors={errors} />
      <FormField label="Address" name="address" value={form.address} onChange={handleChange} errors={errors} />
      <FormField as="textarea" label="Notes" name="notes" rows="3" value={form.notes} onChange={handleChange} errors={errors} />
      <CheckField label="Active" name="is_active" checked={form.is_active} onChange={handleChange} />
    </FormDialog>
  );
}
