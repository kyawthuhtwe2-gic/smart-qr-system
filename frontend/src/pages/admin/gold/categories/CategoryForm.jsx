import { useEffect, useState } from 'react';
import { createCategory, getCategory, updateCategory } from '../../../../api/categories';
import { parseApiError } from '../../../../api/client';
import { useToast } from '../../../../context/ToastContext';
import Alert from '../../../../components/common/Alert';
import FormDialog from '../../../../components/common/FormDialog';
import CheckField from '../../../../components/forms/CheckField';
import FormField from '../../../../components/forms/FormField';

const EMPTY = { name: '', is_active: true, sort_order: '' };

/** Add (no `id`) or edit category dialog. */
export default function CategoryForm({ id = null, onClose, onSaved }) {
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
    getCategory(id)
      .then((c) => {
        if (active) {
          setForm({ name: c.name, is_active: c.is_active, sort_order: String(c.sort_order) });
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
    const payload = {
      name: form.name,
      is_active: form.is_active,
      ...(form.sort_order !== '' ? { sort_order: Number(form.sort_order) } : {}),
    };
    try {
      await (editing ? updateCategory(id, payload) : createCategory(payload));
      toast.success(editing ? 'Category updated.' : 'Category created.');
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
    <FormDialog title={editing ? 'Edit category' : 'Add category'} loading={loading} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <FormField label="Name" name="name" value={form.name} onChange={handleChange} errors={errors} maxLength={255} required />
      <FormField label="Sort order" name="sort_order" type="number" min="0" value={form.sort_order} onChange={handleChange} errors={errors} help="Lower numbers appear first. Leave empty to add at the end." />
      <CheckField label="Active (shown to customers)" name="is_active" checked={form.is_active} onChange={handleChange} />
    </FormDialog>
  );
}
