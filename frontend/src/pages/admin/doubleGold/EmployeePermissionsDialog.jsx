import { useState } from 'react';
import { updateEmployee } from '../../../api/employees';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import { PERMISSION_OPTIONS } from '../../../utils/permissions';

/** Pick what an employee may open. Cancel discards the changes; Apply saves them. */
export default function EmployeePermissionsDialog({ employee, onClose, onSaved }) {
  const toast = useToast();
  const [permissions, setPermissions] = useState(employee.permissions || []);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Ticking Edit access also ticks View only; unticking View only also removes Edit access.
  const toggle = (key, editKey, viewKey) => {
    setPermissions((prev) => {
      const held = new Set(prev);
      if (held.has(key)) {
        held.delete(key);
        if (!viewKey) {
          held.delete(editKey);
        }
      } else {
        held.add(key);
        if (viewKey) {
          held.add(viewKey);
        }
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
    <FormDialog title={`Permissions: ${employee.name}`} submitLabel="Apply" showSubmitIcon={false} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <div className="row g-3">
        {PERMISSION_OPTIONS.map(({ key, label, editKey }) => (
          <div key={key} className="col-sm-6">
            {editKey ? (
              <>
                <div className="fw-semibold small mb-1">{label}</div>
                <div className="d-flex gap-3">
                  <div className="form-check">
                    <input id={`perm-${key}`} type="checkbox" className="form-check-input" checked={permissions.includes(key)} onChange={() => toggle(key, editKey)} />
                    <label htmlFor={`perm-${key}`} className="form-check-label">View only</label>
                  </div>
                  <div className="form-check">
                    <input id={`perm-${editKey}`} type="checkbox" className="form-check-input" checked={permissions.includes(editKey)} onChange={() => toggle(editKey, editKey, key)} />
                    <label htmlFor={`perm-${editKey}`} className="form-check-label">Edit access</label>
                  </div>
                </div>
              </>
            ) : (
              <div className="form-check">
                <input id={`perm-${key}`} type="checkbox" className="form-check-input" checked={permissions.includes(key)} onChange={() => toggle(key)} />
                <label htmlFor={`perm-${key}`} className="form-check-label fw-semibold">{label}</label>
              </div>
            )}
          </div>
        ))}
      </div>
    </FormDialog>
  );
}
