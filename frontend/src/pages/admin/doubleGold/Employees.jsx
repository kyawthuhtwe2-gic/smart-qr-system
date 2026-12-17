import { useOutletContext } from 'react-router-dom';
import useNewParam from '../../../hooks/useNewParam';
import { useCallback, useEffect, useState } from 'react';
import { ArrowUpDown, CircleCheck, KeyRound, Pencil, Plus, ShieldCheck, Trash2, Users } from 'lucide-react';
import { deleteEmployee, listEmployees, updateEmployee } from '../../../api/employees';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import useDebounce from '../../../hooks/useDebounce';
import Alert from '../../../components/common/Alert';
import ConfirmModal from '../../../components/common/ConfirmModal';
import EmptyState from '../../../components/common/EmptyState';
import FilterBar from '../../../components/common/FilterBar';
import IconButton from '../../../components/common/IconButton';
import PageHeader from '../../../components/common/PageHeader';
import Pagination from '../../../components/common/Pagination';
import ToggleSwitch from '../../../components/common/ToggleSwitch';
import { LoadingBlock } from '../../../components/common/Spinner';
import EmployeeForm from './EmployeeForm';
import EmployeePermissionsDialog from './EmployeePermissionsDialog';
import EmployeeResetPasswordDialog from './EmployeeResetPasswordDialog';
import '../../../styles/history.css';

const DEFAULT_SORT = 'name:asc';
const SORTS = [
  { value: 'name:asc', label: 'Name A–Z' },
  { value: 'name:desc', label: 'Name Z–A' },
  { value: 'created_at:desc', label: 'Newest first' },
  { value: 'created_at:asc', label: 'Oldest first' },
];
const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_EMPLOYEES_PAGE_SIZE, 10) || 10;

export default function Employees({ embedded = false }) {
  const toast = useToast();
  const permissions = useOutletContext();
  const canInsert = permissions?.can(['employees_insert']);
  const canUpdate = permissions?.can(['employees_update']);
  const canDelete = permissions?.can(['employees_delete']);
  // null = closed, 'new' = add dialog, otherwise the id being edited.
  const openNew = useNewParam(canInsert);
  const [dialog, setDialog] = useState(openNew ? 'new' : null);
  const [permissionsFor, setPermissionsFor] = useState(null);
  const [passwordFor, setPasswordFor] = useState(null);
  const [filters, setFilters] = useState({ search: '', is_active: '', sort: DEFAULT_SORT });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const debouncedSearch = useDebounce(filters.search);
  const { is_active: isActive, sort } = filters;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sort_by, sort_dir] = sort.split(':');
      const params = { page, per_page: PAGE_SIZE, sort_by, sort_dir };
      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }
      if (isActive !== '') {
        params.is_active = isActive;
      }
      setResult(await listEmployees(params));
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, isActive, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const closeDialog = useCallback(() => setDialog(null), []);
  const handleSaved = () => {
    setDialog(null);
    load();
  };

  /** Flip the switch immediately, call the API in the background, roll back if it fails. */
  const toggleActive = async (employee) => {
    if (pendingIds.has(employee.id)) {
      return;
    }
    const snapshot = result;
    const nextActive = !employee.is_active;
    setPendingIds((current) => new Set(current).add(employee.id));
    setResult((current) => ({ ...current, data: current.data.map((e) => (e.id === employee.id ? { ...e, is_active: nextActive } : e)) }));
    try {
      await updateEmployee(employee.id, { name: employee.name, email: employee.email || undefined, is_active: nextActive, permissions: employee.permissions });
      toast.success(`${employee.name} is now ${nextActive ? 'active' : 'inactive'}.`);
      load();
    } catch (err) {
      setResult(snapshot);
      toast.error(parseApiError(err).message);
    } finally {
      setPendingIds((current) => {
        const next = new Set(current);
        next.delete(employee.id);
        return next;
      });
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteEmployee(toDelete.id);
      toast.success(`${toDelete.name} deleted.`);
      setToDelete(null);
      if (result.data.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await load();
      }
    } catch (err) {
      const parsed = parseApiError(err);
      setDeleteError(parsed.errors.employee?.[0] || parsed.message);
    } finally {
      setDeleting(false);
    }
  };

  const filtered = Boolean(debouncedSearch.trim() || isActive !== '');
  const addEmployeeButton = (
    <button type="button" className="btn btn-primary btn-ic" aria-label="Add employee" title="Add employee" onClick={() => setDialog('new')}>
      <Plus size={17} aria-hidden="true" />
      <span className="d-none d-sm-inline">Add employee</span>
    </button>
  );

  return (
    <div className="dg-page">
      {embedded ? (
        canInsert && <div className="d-flex justify-content-end mb-3">{addEmployeeButton}</div>
      ) : (
        <PageHeader
          title="Employees"
          subtitle="Choose what each employee can view or change. Employees without Reports or All sales only see their own sales."
          actions={canInsert && addEmployeeButton}
        />
      )}

      <FilterBar
        filters={[
          { key: 'search', label: 'Search', type: 'text', pinned: true, placeholder: 'Search name or phone' },
          {
            key: 'is_active',
            label: 'Account status',
            icon: CircleCheck,
            type: 'select',
            options: [
              { value: '', label: 'Any account status' },
              { value: '1', label: 'Active' },
              { value: '0', label: 'Inactive' },
            ],
          },
          { key: 'sort', label: 'Sort by', icon: ArrowUpDown, type: 'select', empty: DEFAULT_SORT, options: SORTS },
        ]}
        values={filters}
        onChange={(key, v) => {
          setFilters((f) => ({ ...f, [key]: v }));
          setPage(1);
        }}
      />

      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={load}>Retry</button>}>{error}</Alert>}

      <div className={`sync-status${pendingIds.size ? ' is-active' : ''}`} role="status" aria-live="polite">
        <span className="sync-status-label">{pendingIds.size ? `Saving ${pendingIds.size > 1 ? `${pendingIds.size} changes` : 'change'}...` : ''}</span>
        <div className="sync-bar" role="progressbar" aria-label="Saving changes" aria-hidden={!pendingIds.size} />
      </div>

      <div className="card">
        {loading ? (
          <LoadingBlock />
        ) : result.data.length === 0 ? (
          <EmptyState
            icon={Users}
            title={filtered ? 'No matching employees' : 'No employees yet'}
            action={
              !filtered && canInsert && (
                <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog('new')}>
                  <Plus size={16} aria-hidden="true" />
                  Add employee
                </button>
              )
            }
          >
            {filtered ? 'Try changing or clearing the filters.' : 'Add an employee, then choose them when making a sale.'}
          </EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table app-table responsive-table align-middle mb-0">
              <thead>
                <tr>
                  <th className="col-no">No</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th className="col-status">Account</th>
                  <th className="col-actions text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((employee, index) => (
                  <tr key={employee.id}>
                    <td data-label="No">{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td data-label="Name"><span className="fw-semibold">{employee.name}</span></td>
                    <td data-label="Email">{employee.email || '—'}</td>
                    <td data-label="Phone">{employee.phone || '—'}</td>
                    <td data-label="Account">
                      <ToggleSwitch
                        on={employee.is_active}
                        label={`Employee ${employee.name}`}
                        title={employee.is_active ? 'Click to deactivate employee' : 'Click to activate employee'}
                        disabled={!canUpdate || pendingIds.has(employee.id)}
                        onClick={() => toggleActive(employee)}
                      />
                    </td>
                    <td data-label="" className="text-end text-nowrap cell-actions">
                      <div className="d-inline-flex gap-2">
                        {canUpdate && (
                          <>
                        <IconButton icon={ShieldCheck} label={`Permissions for ${employee.name}`} onClick={() => setPermissionsFor(employee)} variant="outline-primary" />
                        {employee.email && <IconButton icon={KeyRound} label={`Reset password for ${employee.name}`} onClick={() => setPasswordFor(employee)} variant="outline-primary" />}
                        <IconButton icon={Pencil} label={`Edit ${employee.name}`} onClick={() => setDialog(employee.id)} variant="outline-primary" />
                          </>
                        )}
                        {canDelete && <IconButton
                          icon={Trash2}
                          label={`Delete ${employee.name}`}
                          variant="outline-danger"
                          onClick={() => {
                            setDeleteError('');
                            setToDelete(employee);
                          }}
                        />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination meta={result.meta} onPage={setPage} />

      {permissionsFor && (
        <EmployeePermissionsDialog
          employee={permissionsFor}
          onClose={() => setPermissionsFor(null)}
          onSaved={() => {
            setPermissionsFor(null);
            load();
          }}
        />
      )}
      {dialog && <EmployeeForm id={dialog === 'new' ? null : dialog} onClose={closeDialog} onSaved={handleSaved} />}
      {passwordFor && (
        <EmployeeResetPasswordDialog
          employee={passwordFor}
          onClose={() => setPasswordFor(null)}
          onSaved={() => {
            setPasswordFor(null);
            load();
          }}
        />
      )}

      {toDelete && (
        <ConfirmModal title="Delete employee" confirmLabel="Delete" danger busy={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          Delete <strong>{toDelete.name}</strong>?
          {toDelete.sales_count > 0 && (
            <div className="text-secondary small mt-2">
              This employee has {toDelete.sales_count} sale(s) and can't be deleted. Mark them inactive instead.
            </div>
          )}
        </ConfirmModal>
      )}
    </div>
  );
}
