import { useCallback, useEffect, useState } from 'react';
import { ArrowUpDown, CircleCheck, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { deleteWaiter, listWaiters, updateWaiter } from '../../../api/waiters';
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
import StatusBadge from '../../../components/common/StatusBadge';
import { LoadingBlock } from '../../../components/common/Spinner';
import WaiterForm from './WaiterForm';
import '../../../styles/history.css';

const DEFAULT_SORT = 'name:asc';
const SORTS = [
  { value: 'name:asc', label: 'Name A–Z' },
  { value: 'name:desc', label: 'Name Z–A' },
  { value: 'created_at:desc', label: 'Newest first' },
  { value: 'created_at:asc', label: 'Oldest first' },
];
const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_WAITERS_PAGE_SIZE, 10) || 10;

export default function Waiters() {
  const toast = useToast();
  // null = closed, 'new' = add dialog, otherwise the id being edited.
  const [dialog, setDialog] = useState(null);
  const [filters, setFilters] = useState({ search: '', is_active: '', sort: DEFAULT_SORT });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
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
      setResult(await listWaiters(params));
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

  const toggleActive = async (waiter) => {
    try {
      await updateWaiter(waiter.id, { name: waiter.name, email: waiter.email || undefined, is_active: !waiter.is_active });
      toast.success(`${waiter.name} is now ${waiter.is_active ? 'inactive' : 'active'}.`);
      await load();
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteWaiter(toDelete.id);
      toast.success(`${toDelete.name} deleted.`);
      setToDelete(null);
      if (result.data.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await load();
      }
    } catch (err) {
      const parsed = parseApiError(err);
      setDeleteError(parsed.errors.waiter?.[0] || parsed.message);
    } finally {
      setDeleting(false);
    }
  };

  const filtered = Boolean(debouncedSearch.trim() || isActive !== '');

  return (
    <div className="dg-page">
      <PageHeader
        title="Waiters"
        subtitle="Waiters sign in with their own account to use Sales and Sales history. They only see their own sales."
        actions={
          <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog('new')}>
            <Plus size={17} aria-hidden="true" />
            Add waiter
          </button>
        }
      />

      <FilterBar
        filters={[
          { key: 'search', label: 'Name', type: 'text', pinned: true, placeholder: 'Search name or phone' },
          {
            key: 'is_active',
            label: 'Status',
            icon: CircleCheck,
            type: 'select',
            options: [
              { value: '', label: 'All statuses' },
              { value: '1', label: 'Active' },
              { value: '0', label: 'Inactive' },
            ],
          },
          { key: 'sort', label: 'Sort', icon: ArrowUpDown, type: 'select', empty: DEFAULT_SORT, options: SORTS },
        ]}
        values={filters}
        onChange={(key, v) => {
          setFilters((f) => ({ ...f, [key]: v }));
          setPage(1);
        }}
      />

      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={load}>Retry</button>}>{error}</Alert>}

      <div className="card">
        {loading ? (
          <LoadingBlock />
        ) : result.data.length === 0 ? (
          <EmptyState
            icon={Users}
            title={filtered ? 'No matching waiters' : 'No waiters yet'}
            action={
              !filtered && (
                <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog('new')}>
                  <Plus size={16} aria-hidden="true" />
                  Add waiter
                </button>
              )
            }
          >
            {filtered ? 'Try changing or clearing the filters.' : 'Add a waiter, then choose them when making a sale.'}
          </EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table app-table responsive-table align-middle mb-0">
              <thead>
                <tr>
                  <th className="col-no">No</th>
                  <th>Waiter</th>
                  <th>Login email</th>
                  <th>Phone</th>
                  <th className="col-count text-center">Sales</th>
                  <th className="col-status">Status</th>
                  <th className="col-actions text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((waiter, index) => (
                  <tr key={waiter.id}>
                    <td data-label="No">{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td data-label="Waiter"><span className="fw-semibold">{waiter.name}</span></td>
                    <td data-label="Login email">{waiter.email || '—'}</td>
                    <td data-label="Phone">{waiter.phone || '—'}</td>
                    <td data-label="Sales" className="text-md-center">{waiter.sales_count}</td>
                    <td data-label="Status">
                      <StatusBadge on={waiter.is_active} onClick={() => toggleActive(waiter)} />
                    </td>
                    <td data-label="" className="text-end text-nowrap cell-actions">
                      <div className="d-inline-flex gap-2">
                        <IconButton icon={Pencil} label={`Edit ${waiter.name}`} onClick={() => setDialog(waiter.id)} variant="outline-primary" />
                        <IconButton
                          icon={Trash2}
                          label={`Delete ${waiter.name}`}
                          variant="outline-danger"
                          onClick={() => {
                            setDeleteError('');
                            setToDelete(waiter);
                          }}
                        />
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

      {dialog && <WaiterForm id={dialog === 'new' ? null : dialog} onClose={closeDialog} onSaved={handleSaved} />}

      {toDelete && (
        <ConfirmModal title="Delete waiter" confirmLabel="Delete" danger busy={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          Delete <strong>{toDelete.name}</strong>?
          {toDelete.sales_count > 0 && (
            <div className="text-secondary small mt-2">
              This waiter has {toDelete.sales_count} sale(s) and can't be deleted. Mark them inactive instead.
            </div>
          )}
        </ConfirmModal>
      )}
    </div>
  );
}
