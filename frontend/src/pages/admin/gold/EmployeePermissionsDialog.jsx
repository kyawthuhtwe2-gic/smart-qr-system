import { useState } from 'react';
import { Calculator, Crown, Eraser, Mail, RotateCcw, ShieldCheck, ShoppingCart, User, Warehouse, BriefcaseBusiness } from 'lucide-react';
import { updateEmployee } from '../../../api/employees';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import { normalizePermissions, PERMISSION_OPTIONS, PERMISSION_PRESETS } from '../../../utils/permissions';

const PRESET_ICONS = { cashier: ShoppingCart, manager: BriefcaseBusiness, warehouse: Warehouse, accountant: Calculator, full: Crown };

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
      <div className="rounded-3 border bg-body-tertiary p-3 mb-3 d-flex flex-wrap align-items-center gap-3">
        <span className="d-inline-flex align-items-center justify-content-center rounded-circle bg-primary-subtle text-primary fw-bold flex-shrink-0" style={{ width: 44, height: 44 }} aria-hidden="true">
          {(employee.name || '?').charAt(0).toUpperCase()}
        </span>
        <div className="flex-grow-1" style={{ minWidth: 0 }}>
          <div className="fw-semibold text-break">{employee.name}</div>
          {employee.email && (
            <div className="d-inline-flex align-items-center gap-1 text-secondary small text-break">
              <Mail size={14} aria-hidden="true" />
              {employee.email}
            </div>
          )}
        </div>
        <span className="app-badge app-badge-primary d-inline-flex align-items-center gap-1">
          <User size={14} aria-hidden="true" />
          Employee
        </span>
      </div>
      <div className="rounded-3 border p-3 mb-3">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
          <div>
            <div className="fw-semibold">Recommended roles</div>
            <small className="text-secondary">Pick a role to fill in the permissions, then fine-tune below.</small>
          </div>
          <div className="d-flex gap-2 flex-shrink-0">
            <button type="button" className="btn btn-sm btn-outline-secondary btn-ic" title="Uncheck everything" onClick={() => setPermissions([])}>
              <Eraser size={14} aria-hidden="true" />
              Clear
            </button>
            <button type="button" className="btn btn-sm btn-outline-secondary btn-ic" title="Restore saved permissions" onClick={() => setPermissions(normalizePermissions(employee.permissions || []))}>
              <RotateCcw size={14} aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2" role="group" aria-label="Recommended roles">
          {PERMISSION_PRESETS.map((preset) => {
            const Icon = PRESET_ICONS[preset.id] || ShieldCheck;
            return (
              <button key={preset.id} type="button" className="btn btn-sm btn-outline-primary btn-ic rounded-pill px-3" onClick={() => setPermissions(preset.permissions)}>
                <Icon size={14} aria-hidden="true" />
                {preset.label}
              </button>
            );
          })}
        </div>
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
