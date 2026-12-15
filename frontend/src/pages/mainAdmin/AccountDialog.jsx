import { useState } from 'react';
import { createShopAdmin, resetShopAdminPassword, updateShopAdminName } from '../../api/mainAdmin';
import { parseApiError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import Alert from '../../components/common/Alert';
import FormDialog from '../../components/common/FormDialog';
import FormField from '../../components/forms/FormField';

/**
 * One dialog for creating an account or resetting its password.
 * mode: 'create' | 'password'. `row` is the account being edited.
 */
export default function AccountDialog({ mode, row, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: row?.name || '', email: '', phone: row?.phone || '', password: '' });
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
        await createShopAdmin({ name: form.name.trim(), email: form.email, phone: form.phone.trim(), password: form.password });
        toast.success('Account created.');
      } else if (mode === 'edit') {
        await updateShopAdminName(row.id, form.name.trim(), form.phone.trim());
        toast.success('Account updated.');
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

  const title = { create: 'Add account', edit: 'Edit account', password: 'Reset password' }[mode];

  return (
    <FormDialog title={title} submitLabel={mode === 'create' ? 'Create' : 'Save'} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      {(mode === 'create' || mode === 'edit') && (
        <FormField label="Account name" name="name" value={form.name} onChange={handleChange} errors={errors} maxLength={100} autoComplete="off" required />
      )}
      {mode === 'create' && (
        <FormField label="Email" name="email" type="email" value={form.email} onChange={handleChange} errors={errors} maxLength={255} autoComplete="off" required />
      )}
      {(mode === 'create' || mode === 'edit') && (
        <FormField label="Phone no" name="phone" type="tel" value={form.phone} onChange={handleChange} errors={errors} maxLength={50} autoComplete="off" />
      )}
      {mode !== 'edit' && <FormField
        label={mode === 'password' ? 'New password' : 'Password'}
        name="password"
        type="password"
        value={form.password}
        onChange={handleChange}
        errors={errors}
        autoComplete="new-password"
        help={mode === 'password' ? `Sets a new password for ${row.email} and signs them out everywhere. At least 8 characters.` : 'At least 8 characters. A shop is created automatically with the Gold package.'}
        required
      />}
    </FormDialog>
  );
}
