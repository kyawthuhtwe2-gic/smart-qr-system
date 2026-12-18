import { useState } from 'react';
import { Mail, User } from 'lucide-react';
import { updateEmployee } from '../../../api/employees';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import { normalizePermissions, PERMISSION_OPTIONS, PERMISSION_PRESETS } from '../../../utils/permissions';

/** Edit an employee's view, insert, update, and delete access. Cancel discards changes. */
export default function EmployeePermissionsDialog({ employee, onClose, onSaved }) {
  const toast = useToast();
  const [permissions, setPermissions] = useState(() => normalizePermissions(employee.permissions || []));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const toggleView = (option) => {
    setPermissions((prev) => {
      const held = new Set(prev);
      if (held.has(option.key)) {
        held.delete(option.key);
        held.delete(option.legacyEditKey);
        ['insertKey', 'updateKey', 'deleteKey'].forEach((action) => {
          if (option[action]) {
            held.delete(option[action]);
          }
        });
      } else {
        held.add(option.key);
      }
      return [...held];
    });
  };

  const toggleAction = (option, actionKey) => {
    setPermissions((prev) => {
      const held = new Set(prev);
      held.delete(option.legacyEditKey);
      if (held.has(actionKey)) {
        held.delete(actionKey);
      } else {
        held.add(actionKey);
        held.add(option.key);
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
    <FormDialog title="Employee permissions" submitLabel="Apply" showSubmitIcon={false} size="lg" submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <div className="d-flex align-items-center justify-content-between gap-3 rounded-3 border px-3 py-2 mb-3 bg-body-tertiary">
        <span className="d-inline-flex align-items-center gap-2 text-secondary small">
          <User size={16} aria-hidden="true" />
          Employee
        </span>
        <span className="fw-semibold text-break text-end">{employee.name}</span>
      </div>
      {employee.email && (
        <div className="d-flex align-items-center justify-content-between gap-3 rounded-3 border px-3 py-2 mb-3 bg-body-tertiary">
          <span className="d-inline-flex align-items-center gap-2 text-secondary small">
            <Mail size={16} aria-hidden="true" />
            Account
          </span>
          <span className="fw-semibold text-break text-end">{employee.email}</span>
        </div>
      )}
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3" role="group" aria-label="Recommended roles">
        <span className="text-secondary small me-1">Recommended:</span>
        {PERMISSION_PRESETS.map((preset) => (
          <button key={preset.id} type="button" className="btn btn-sm btn-outline-primary" onClick={() => setPermissions(preset.permissions)}>
            {preset.label}
          </button>
        ))}
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setPermissions([])}>Clear</button>
        <button type="button" className="btn btn-sm btn-outline-secondary ms-auto" onClick={() => setPermissions(normalizePermissions(employee.permissions || []))}>Reset</button>
      </div>
      <div className="table-responsive">
        <table className="table app-table responsive-table employee-permissions-table align-middle mb-0">
          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th scope="col" className="text-center">View</th>
              <th scope="col" className="text-center">Insert</th>
              <th scope="col" className="text-center">Update</th>
              <th scope="col" className="text-center">Delete</th>
            </tr>
          </thead>
          <tbody>
            {PERMISSION_OPTIONS.map((option) => (
              <tr key={option.key}>
                <th scope="row" className="fw-semibold">
                  {option.label}
                  {option.description && <small className="d-block fw-normal text-secondary">{option.description}</small>}
                </th>
                <td className="text-center" data-label="View">
                  <input type="checkbox" className="form-check-input" aria-label={`${option.label} view`} checked={permissions.includes(option.key)} onChange={() => toggleView(option)} />
                </td>
                {['insert', 'update', 'delete'].map((action) => {
                  const actionKey = option[`${action}Key`];
                  const actionLabel = option[`${action}Label`] || `${option.label} ${action}`;
                  const actionHeading = action.charAt(0).toUpperCase() + action.slice(1);
                  return (
                    <td key={action} className="text-center" data-label={actionHeading}>
                      {actionKey ? (
                        <>
                          <input
                            type="checkbox"
                            className="form-check-input"
                            aria-label={actionLabel}
                            title={option[`${action}Label`] || undefined}
                            checked={permissions.includes(actionKey)}
                            onChange={() => toggleAction(option, actionKey)}
                          />
                          {option[`${action}Label`] && <small className="d-block text-secondary">{option[`${action}Label`]}</small>}
                        </>
                      ) : (
                        <span className="text-secondary" aria-label="Not applicable">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </FormDialog>
  );
}
