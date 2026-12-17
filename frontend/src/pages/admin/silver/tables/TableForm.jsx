import { useEffect, useState } from 'react';
import { parseApiError } from '../../../../api/client';
import { createTable, getTable, updateTable } from '../../../../api/tables';
import { useToast } from '../../../../context/ToastContext';
import Alert from '../../../../components/common/Alert';
import FormDialog from '../../../../components/common/FormDialog';
import CheckField from '../../../../components/forms/CheckField';
import FormField from '../../../../components/forms/FormField';

/** Add (no `id`) or edit QR code dialog. */
export default function TableForm({ id = null, onClose, onSaved }) {
  const editing = Boolean(id);
  const toast = useToast();
  const [form, setForm] = useState({ table_number: '', is_active: true });
  const [loading, setLoading] = useState(editing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!editing) {
      return undefined;
    }
    let active = true;
    getTable(id)
      .then((t) => active && setForm({ table_number: t.table_number, is_active: t.is_active }))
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
      await (editing ? updateTable(id, form) : createTable(form));
      toast.success(editing ? 'QR code updated.' : 'QR code created. Its QR code is ready.');
      onSaved();
    } catch (err) {
      const parsed = parseApiError(err);
      setError(parsed.message);
      setErrors(parsed.errors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDialog title={editing ? 'Edit QR code' : 'Add QR code'} loading={loading} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <FormField label="QR code name" name="table_number" value={form.table_number} onChange={handleChange} errors={errors} maxLength={50} placeholder="Table 06, Counter 1" required />
      <CheckField label="Active" name="is_active" checked={form.is_active} onChange={handleChange} help="Inactive QR codes reject scans. Renaming keeps the same QR code." />
      {!editing && <p className="text-secondary small mb-0">A unique QR code is generated automatically when the QR code is created.</p>}
    </FormDialog>
  );
}
