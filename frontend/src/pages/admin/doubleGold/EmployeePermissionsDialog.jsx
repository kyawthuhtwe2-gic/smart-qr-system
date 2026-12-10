import { useState } from 'react';
import { updateEmployee } from '../../../api/employees';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import { PERMISSION_OPTIONS } from '../../../utils/permissions';

/** Pick what an employee may open, as a table. Cancel discards the changes; Apply saves them. */
export default function EmployeePermissionsDialog({ employee, onClose, onSaved }) {
  const toast = useToast();
  const [permissions, setPermissions] = useState(employee.permissions || []);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Ticking Edit access also ticks View only; unticking View only also removes Edit access.
  const toggle = (key, editKey, isEdit) => {
    setPermissions((prev) => {
      const held = new Set(prev);
      if (isEdit) {
        if (held.has(editKey)) {
          held.delete(editKey);
        } else {
          held.add(editKey);
          held.add(key);
        }
      } else if (held.has(key)) {
        held.delete(key);
        if (editKey) {
          held.delete(editKey);
        }
      } else {
        held.add(key);
      }
      return [...held];
    });
  };

  // Both: grants view and edit together, or clears both.
  const toggleBoth = (key, editKey) => {
    setPermissions((prev) => {
      const held = new Set(prev);
      if (held.has(key) && held.has(editKey)) {
        held.delete(key);
        held.delete(editKey);
      } else {
        held.add(key);
        held.add(editKey);
      }
      return [...held];
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await updateEmployee(employee.id, { name: employee.name, email: employee.email || undefined, is_active: employee.is_active, permissions });
      toast.success(`Permissions updated for ${employee.name}.`);
      onSaved();
    } catch (err) {
      const parsed = parseApiError(err);
      setError(parsed.errors.permissions?.[0] || parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDialog title={`Permissions: ${employee.name}`} submitLabel="Apply" showSubmitIcon={false} size="lg" submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <div className="table-responsive">
        <table className="table align-middle mb-0">
          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th scope="col" className="text-center">View only</th>
              <th scope="col" className="text-center">Edit access</th>
              <th scope="col" className="text-center">Both</th>
            </tr>
          </thead>
          <tbody>
            {PERMISSION_OPTIONS.map(({ key, label, editKey }) => (
              <tr key={key}>
                <th scope="row" className="fw-semibold">{label}</th>
                <td className="text-center">
                  <input type="checkbox" className="form-check-input" aria-label={`${label} view only`} checked={permissions.includes(key)} onChange={() => toggle(key, editKey, false)} />
                </td>
                <td className="text-center">
                  {editKey ? (
                    <input type="checkbox" className="form-check-input" aria-label={`${label} edit access`} checked={permissions.includes(editKey)} onChange={() => toggle(key, editKey, true)} />
                  ) : (
                    <span className="text-secondary" aria-label="Not applicable">—</span>
                  )}
                </td>
                <td className="text-center">
                  {editKey ? (
                    <input type="checkbox" className="form-check-input" aria-label={`${label} view and edit`} checked={permissions.includes(key) && permissions.includes(editKey)} onChange={() => toggleBoth(key, editKey)} />
                  ) : (
                    <span className="text-secondary" aria-label="Not applicable">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </FormDialog>
  );
}
