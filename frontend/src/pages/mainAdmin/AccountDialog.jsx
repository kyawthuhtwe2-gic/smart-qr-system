import { useState } from 'react';
import { createShopAdmin, resetShopAdminPassword, updateShopAdminEmail } from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import Alert from '../../components/common/Alert';
import FormDialog from '../../components/common/FormDialog';
import FormField from '../../components/forms/FormField';

/**
 * One dialog for the three form actions.
 * mode: 'create' | 'email' | 'password'. `row` is the account being edited.
 */
export default function AccountDialog({ mode, row, onClose, onSaved }) {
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
