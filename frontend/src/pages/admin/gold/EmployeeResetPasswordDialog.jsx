import { useState } from 'react';
import { updateEmployee } from '../../../api/employees';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import FormField from '../../../components/forms/FormField';

/** Sets a new password for an employee and signs them out everywhere. */
export default function EmployeeResetPasswordDialog({ employee, onClose, onSaved }) {
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setErrors({});
    try {
      await updateEmployee(employee.id, {
        name: employee.name,
        email: employee.email || undefined,
        phone: employee.phone || undefined,
        notes: employee.notes || undefined,
        is_active: employee.is_active,
        permissions: employee.permissions,
        password,
      });
      toast.success('Password reset. The employee was signed out everywhere.');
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
    <FormDialog title="Reset password" submitLabel="Save" submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <FormField
        label="New password"
        name="password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        errors={errors}
        autoComplete="new-password"
        help={`Sets a new password for ${employee.email} and signs them out everywhere. At least 8 characters.`}
        required
      />
    </FormDialog>
  );
}
