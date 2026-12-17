import { Link, useOutletContext } from 'react-router-dom';
import useNewParam from '../../../hooks/useNewParam';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpDown, CircleCheck, Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { deleteSupplier, listSuppliers, updateSupplier } from '../../../api/warehouse';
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
import SupplierForm from './SupplierForm';
import { WAREHOUSE_SUBTITLES } from './warehouseSubtitles';
import useRolePath from '../../../hooks/useRolePath';
import '../../../styles/history.css';

const DEFAULT_SORT = 'name:asc';
const SORTS = [
  { value: 'name:asc', label: 'Name Aâ€“Z' },
  { value: 'name:desc', label: 'Name Zâ€“A' },
  { value: 'created_at:desc', label: 'Newest first' },
  { value: 'created_at:asc', label: 'Oldest first' },
];
const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_SUPPLIERS_PAGE_SIZE, 10) || 10;

export default function Suppliers() {
  const toast = useToast();
  const rolePath = useRolePath();
  const permissions = useOutletContext();
  const canInsert = permissions?.can(['warehouse_insert']);
  const canUpdate = permissions?.can(['warehouse_update']);
  const canDelete = permissions?.can(['warehouse_delete']);
  // null = closed, 'new' = add dialog, otherwise the id being edited.
  const openNew = useNewParam(canInsert);
  const [dialog, setDialog] = useState(openNew ? 'new' : null);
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
      setResult(await listSuppliers(params));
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

  const toggleActive = async (supplier) => {
    try {
      await updateSupplier(supplier.id, { is_active: !supplier.is_active });
      toast.success(`${supplier.name} is now ${supplier.is_active ? 'inactive' : 'active'}.`);
      await load();
    } catch (err) {
      toast.error(parseApiError(err).message);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteSupplier(toDelete.id);
      toast.success(`${toDelete.name} deleted.`);
      setToDelete(null);
      if (result.data.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await load();
      }
    } catch (err) {
      const parsed = parseApiError(err);
      setDeleteError(parsed.errors.supplier?.[0] || parsed.message);
    } finally {
      setDeleting(false);
    }
  };

  const filtered = Boolean(debouncedSearch.trim() || isActive !== '');

  return (
    <div className="dg-page">
      <Link to={rolePath('/warehouse')} className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to warehouse
      </Link>
      <PageHeader
        title="Suppliers"
        subtitle={WAREHOUSE_SUBTITLES.supplier}
        actions={
          canInsert && (
          <button type="button" className="btn btn-primary btn-ic" aria-label="Add supplier" title="Add supplier" onClick={() => setDialog('new')}>
            <Plus size={17} aria-hidden="true" />
            <span className="d-none d-sm-inline">Add supplier</span>
          </button>
          )
        }
      />

      <FilterBar
        filters={[
          { key: 'search', label: 'Name', type: 'text', pinned: true, placeholder: 'Search name, contact or phone' },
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
          { key: 'sort', label: 'Sort by', icon: ArrowUpDown, type: 'select', empty: DEFAULT_SORT, options: SORTS },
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
            icon={Truck}
            title={filtered ? 'No matching suppliers' : 'No suppliers yet'}
            action={
              !filtered && canInsert && (
                <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog('new')}>
                  <Plus size={16} aria-hidden="true" />
                  Add supplier
                </button>
              )
            }
          >
            {filtered ? 'Try changing or clearing the filters.' : 'Add a supplier before recording a purchase.'}
          </EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table app-table responsive-table align-middle mb-0">
              <thead>
                <tr>
                  <th className="col-no">No</th>
                  <th>Supplier</th>
                  <th>Contact</th>
                  <th>Phone</th>
                  <th className="col-count text-center">Purchases</th>
                  <th className="col-status">Status</th>
                  <th className="col-actions text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((supplier, index) => (
                  <tr key={supplier.id}>
                    <td data-label="No">{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td data-label="Supplier"><span className="fw-semibold">{supplier.name}</span></td>
                    <td data-label="Contact">{supplier.contact_name || 'â€”'}</td>
                    <td data-label="Phone">{supplier.phone || 'â€”'}</td>
                    <td data-label="Purchases" className="text-md-center">{supplier.purchases_count}</td>
                    <td data-label="Status">
                      <StatusBadge on={supplier.is_active} onClick={canUpdate ? () => toggleActive(supplier) : undefined} />
                    </td>
                    <td data-label="" className="text-end text-nowrap cell-actions">
                      <div className="d-inline-flex gap-2">
                        {canUpdate && <IconButton icon={Pencil} label={`Edit ${supplier.name}`} onClick={() => setDialog(supplier.id)} variant="outline-primary" />}
                        {canDelete && <IconButton
                          icon={Trash2}
                          label={`Delete ${supplier.name}`}
                          variant="outline-danger"
                          onClick={() => {
                            setDeleteError('');
                            setToDelete(supplier);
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

      {dialog && <SupplierForm id={dialog === 'new' ? null : dialog} onClose={closeDialog} onSaved={handleSaved} />}

      {toDelete && (
        <ConfirmModal title="Delete supplier" confirmLabel="Delete" danger busy={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          Delete <strong>{toDelete.name}</strong>?
          {toDelete.purchases_count > 0 && (
            <div className="text-secondary small mt-2">
              This supplier has {toDelete.purchases_count} purchase(s) and can't be deleted. Mark it inactive instead.
            </div>
          )}
        </ConfirmModal>
      )}
    </div>
  );
}
