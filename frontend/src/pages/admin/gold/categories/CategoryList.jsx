import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams, useOutletContext } from 'react-router-dom';
import { ArrowUpDown, CircleCheck, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { deleteCategory, listCategories, updateCategory } from '../../../../api/categories';
import { parseApiError } from '../../../../api/client';
import { useToast } from '../../../../context/ToastContext';
import useDebounce from '../../../../hooks/useDebounce';
import Alert from '../../../../components/common/Alert';
import ConfirmModal from '../../../../components/common/ConfirmModal';
import EmptyState from '../../../../components/common/EmptyState';
import IconButton from '../../../../components/common/IconButton';
import { LoadingBlock } from '../../../../components/common/Spinner';
import PageHeader from '../../../../components/common/PageHeader';
import Pagination from '../../../../components/common/Pagination';
import FilterBar from '../../../../components/common/FilterBar';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import CategoryForm from './CategoryForm';
import useRolePath from '../../../../hooks/useRolePath';

const DEFAULT_SORT = 'sort_order:asc';

const FILTERS = [
  { key: 'search', label: 'Name', type: 'text', pinned: true, placeholder: 'Search categories' },
  {
    key: 'status',
    label: 'Status',
    icon: CircleCheck,
    type: 'select',
    options: [
      { value: '', label: 'All statuses' },
      { value: '1', label: 'Active' },
      { value: '0', label: 'Inactive' },
    ],
  },
  {
    key: 'sort',
    label: 'Sort by',
    icon: ArrowUpDown,
    type: 'select',
    empty: DEFAULT_SORT,
    options: [
      { value: 'sort_order:asc', label: 'Category order' },
      { value: 'name:asc', label: 'Name A–Z' },
      { value: 'name:desc', label: 'Name Z–A' },
      { value: 'created_at:desc', label: 'Newest first' },
      { value: 'created_at:asc', label: 'Oldest first' },
    ],
  },
];

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_CATEGORIES_PAGE_SIZE, 10) || 6;

export default function CategoryList({ embedded = false }) {
  const rolePath = useRolePath();
  const toast = useToast();
  const permissions = useOutletContext();
  const canInsert = permissions?.can(['categories_insert']);
  const canUpdate = permissions?.can(['categories_update']);
  const canDelete = permissions?.can(['categories_delete']);
  const [searchParams, setSearchParams] = useSearchParams();
  // null = closed, 'new' = add dialog, otherwise the id being edited. `?new=1` (dashboard shortcut) opens add.
  const [dialog, setDialog] = useState(searchParams.get('new') && canInsert ? 'new' : null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const debouncedSearch = useDebounce(search);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sort_by, sort_dir] = sort.split(':');
      const params = { page, per_page: PAGE_SIZE, sort_by, sort_dir };
      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }
      if (status !== '') {
        params.is_active = status;
      }
      setResult(await listCategories(params));
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, status, sort]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (searchParams.get('new')) {
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const closeDialog = useCallback(() => setDialog(null), []);
  const handleSaved = () => {
    setDialog(null);
    load();
  };

  /** Flip the switch immediately, call the API in the background, roll back if it fails. */
  const toggleActive = async (category) => {
    if (pendingIds.has(category.id)) {
      return;
    }
    const snapshot = result;
    const nextActive = !category.is_active;
    setPendingIds((current) => new Set(current).add(category.id));
    setResult((current) => ({ ...current, data: current.data.map((c) => (c.id === category.id ? { ...c, is_active: nextActive } : c)) }));
    try {
      await updateCategory(category.id, { is_active: nextActive });
      toast.success(`${category.name} is now ${nextActive ? 'active' : 'inactive'}.`);
      load();
    } catch (err) {
      setResult(snapshot);
      toast.error(parseApiError(err).message);
    } finally {
      setPendingIds((current) => {
        const next = new Set(current);
        next.delete(category.id);
        return next;
      });
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteCategory(toDelete.id);
      toast.success(`${toDelete.name} deleted.`);
      setToDelete(null);
      if (result.data.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await load();
      }
    } catch (err) {
      const parsed = parseApiError(err);
      setDeleteError(parsed.errors.category?.[0] ? `${parsed.message}. ${parsed.errors.category[0]}` : parsed.message);
    } finally {
      setDeleting(false);
    }
  };

  const filtered = Boolean(debouncedSearch.trim() || status !== '');

  return (
    <div>
      <PageHeader
        embedded={embedded}
        title="Categories"
        subtitle="Group your items. Inactive categories are hidden from customers."
        actions={
          canInsert && (
          <button type="button" className="btn btn-primary btn-ic" aria-label="Add category" title="Add category" onClick={() => setDialog('new')}>
            <Plus size={17} aria-hidden="true" />
            <span className="d-none d-sm-inline">Add category</span>
          </button>
          )
        }
      />

      <FilterBar
        filters={FILTERS}
        values={{ search, status, sort }}
        onChange={(key, v) => {
          ({ search: setSearch, status: setStatus, sort: setSort })[key](v);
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
            icon={Tags}
            title={filtered ? 'No matching categories' : 'No categories yet'}
            action={
              !filtered && canInsert && (
                <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog('new')}>
                  <Plus size={16} aria-hidden="true" />
                  Add category
                </button>
              )
            }
          >
            {filtered ? 'Try a different search or status filter.' : 'Create your first category to start adding items.'}
          </EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table app-table responsive-table align-middle mb-0">
              <thead>
                <tr>
                  <th className="col-no">No</th>
                  <th>Name</th>
                  <th className="col-count text-center">Items</th>
                  <th className="col-status">Status</th>
                  <th className="col-actions text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((category, index) => (
                  <tr key={category.id}>
                    <td data-label="No">{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td data-label="Name">
                      <Link to={rolePath(`/settings?tab=items&category_id=${category.id}`)} className="plain-link plain-link-underline fw-semibold" title={`View items in ${category.name}`}>
                        {category.name}
                      </Link>
                    </td>
                    <td data-label="Items" className="text-md-center">
                      {category.items_count}
                    </td>
                    <td data-label="Status">
                      <ToggleSwitch
                        on={category.is_active}
                        label={`Category ${category.name}`}
                        title={category.is_active ? 'Click to deactivate category' : 'Click to activate category'}
                        disabled={!canUpdate || pendingIds.has(category.id)}
                        onClick={() => toggleActive(category)}
                      />
                    </td>
                    <td data-label="" className="text-end text-nowrap cell-actions">
                      <div className="d-inline-flex gap-2">
                        {canUpdate && <IconButton icon={Pencil} label={`Edit ${category.name}`} onClick={() => setDialog(category.id)} variant="outline-primary" />}
                        {canDelete && <IconButton
                          icon={Trash2}
                          label={`Delete ${category.name}`}
                          variant="outline-danger"
                          onClick={() => {
                            setDeleteError('');
                            setToDelete(category);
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

      {dialog && <CategoryForm id={dialog === 'new' ? null : dialog} onClose={closeDialog} onSaved={handleSaved} />}

      {toDelete && (
        <ConfirmModal title="Delete category" confirmLabel="Delete" danger busy={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          Delete <strong>{toDelete.name}</strong>?
          {toDelete.items_count > 0 && (
            <div className="text-secondary small mt-2">
              This category has {toDelete.items_count} item(s). The server will refuse to delete it until they are moved or removed.
            </div>
          )}
        </ConfirmModal>
      )}
    </div>
  );
}
