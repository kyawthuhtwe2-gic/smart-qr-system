import { useCallback, useEffect, useState } from 'react';
import LogoImage from '../../../../components/common/LogoImage';
import { Link, useSearchParams, useOutletContext } from 'react-router-dom';
import { ArrowLeft, ArrowUpDown, CircleCheck, Image as ImageIcon, Pencil, Plus, Star, Tags, Trash2, Package } from 'lucide-react';
import { listCategories } from '../../../../api/categories';
import { parseApiError } from '../../../../api/client';
import { deleteItem, listItems, setItemAvailability } from '../../../../api/items';
import { useToast } from '../../../../context/ToastContext';
import useCurrency from '../../../../hooks/useCurrency';
import useDebounce from '../../../../hooks/useDebounce';
import { formatPrice } from '../../../../utils/format';
import Alert from '../../../../components/common/Alert';
import ConfirmModal from '../../../../components/common/ConfirmModal';
import EmptyState from '../../../../components/common/EmptyState';
import IconButton from '../../../../components/common/IconButton';
import { LoadingBlock } from '../../../../components/common/Spinner';
import PageHeader from '../../../../components/common/PageHeader';
import Pagination from '../../../../components/common/Pagination';
import FilterBar from '../../../../components/common/FilterBar';
import ToggleSwitch from '../../../../components/common/ToggleSwitch';
import ItemForm from './ItemForm';
import useRolePath from '../../../../hooks/useRolePath';

const SORTS = [
  { value: 'sort_order:asc', label: 'Item order' },
  { value: 'name:asc', label: 'Name A–Z' },
  { value: 'price:asc', label: 'Price low–high' },
  { value: 'price:desc', label: 'Price high–low' },
  { value: 'updated_at:desc', label: 'Recently updated' },
];

const DEFAULT_SORT = 'sort_order:asc';

const PAGE_SIZE =Number.parseInt(import.meta.env.VITE_ITEMS_PAGE_SIZE, 10) || 6;

export default function ItemList({ embedded = false }) {
  const rolePath = useRolePath();
  const toast = useToast();
  const permissions = useOutletContext();
  const canInsert = permissions?.can(['items_insert']);
  const canUpdate = permissions?.can(['items_update']);
  const canDelete = permissions?.can(['items_delete']);
  const currency = useCurrency();
  const [searchParams, setSearchParams] = useSearchParams();
  // null = closed, 'new' = add dialog, otherwise the id being edited. `?new=1` (dashboard shortcut) opens add.
  const [dialog, setDialog] = useState(searchParams.get('new') && canInsert ? 'new' : null);
  const [filters, setFilters] = useState({ search: '', category_ids: searchParams.get('category_id') ? [searchParams.get('category_id')] : [], is_available: '', is_featured: '', sort: 'sort_order:asc' });
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [result, setResult] = useState({ data: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const debouncedSearch = useDebounce(filters.search);

  useEffect(() => {
    listCategories({ per_page: 100, sort_by: 'sort_order' })
      .then((r) => setCategories(r.data))
      .catch(() => {});
  }, []);

  const { category_ids: categoryIds, is_available: isAvailable, is_featured: isFeatured, sort } = filters;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sort_by, sort_dir] = sort.split(':');
      const params = { page, per_page: PAGE_SIZE, sort_by, sort_dir };
      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }
      if (categoryIds.length > 0) {
        params.category_ids = categoryIds;
      }
      if (isAvailable !== '') {
        params.is_available = isAvailable;
      }
      if (isFeatured !== '') {
        params.is_featured = isFeatured;
      }
      setResult(await listItems(params));
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, categoryIds, isAvailable, isFeatured, sort]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (searchParams.has('new')) {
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
  const toggleAvailability = async (item) => {
    if (pendingIds.has(item.id)) {
      return;
    }
    const snapshot = result;
    const nextAvailable = !item.is_available;
    setPendingIds((current) => new Set(current).add(item.id));
    setResult((current) => ({ ...current, data: current.data.map((i) => (i.id === item.id ? { ...i, is_available: nextAvailable } : i)) }));
    try {
      await setItemAvailability(item.id, nextAvailable);
      toast.success(`${item.name} is now ${nextAvailable ? 'available' : 'unavailable'}.`);
      load();
    } catch (err) {
      setResult(snapshot);
      toast.error(parseApiError(err).message);
    } finally {
      setPendingIds((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteItem(toDelete.id);
      toast.success(`${toDelete.name} deleted.`);
      setToDelete(null);
      if (result.data.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await load();
      }
    } catch (err) {
      setDeleteError(parseApiError(err).message);
    } finally {
      setDeleting(false);
    }
  };

  const singleCategoryId = categoryIds.length === 1 ? categoryIds[0] : '';
  const filtered = Boolean(debouncedSearch.trim() || categoryIds.length > 0 || isAvailable || isFeatured);

  return (
    <div>
      {categoryIds.length > 0 && (
        <Link to={rolePath('/settings?tab=categories')} className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          All categories
        </Link>
      )}
      <PageHeader
        embedded={embedded}
        title={categories.find((c) => String(c.id) === String(singleCategoryId))?.name || 'Items'}
        subtitle="Items, prices and availability. Changes appear to customers immediately."
        actions={
          canInsert && (
          <button type="button" className="btn btn-primary btn-ic" aria-label="Add item" title="Add item" onClick={() => setDialog('new')}>
            <Plus size={17} aria-hidden="true" />
            <span className="d-none d-sm-inline">Add item</span>
          </button>
          )
        }
      />

      <FilterBar
        filters={[
          { key: 'search', label: 'Name', type: 'text', pinned: true, placeholder: 'Search by name' },
          { key: 'category_ids', label: 'Category', icon: Tags, type: 'select', multiple: true, options: [{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: String(c.id), label: c.name }))] },
          { key: 'is_available', label: 'Availability', icon: CircleCheck, type: 'select', options: [{ value: '', label: 'Any availability' }, { value: '1', label: 'Available' }, { value: '0', label: 'Unavailable' }] },
          { key: 'is_featured', label: 'Recommended', icon: Star, type: 'select', options: [{ value: '', label: 'Recommended or not' }, { value: '1', label: 'Recommended' }, { value: '0', label: 'Not recommended' }] },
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
            icon={Package}
            title={filtered ? 'No matching items' : 'No items yet'}
            action={
              !filtered && canInsert && (
                <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog('new')}>
                  <Plus size={16} aria-hidden="true" />
                  Add item
                </button>
              )
            }
          >
            {filtered ? 'Try changing or clearing the filters.' : 'Add your first item to get started.'}
          </EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table app-table responsive-table item-table align-middle mb-0">
              <thead>
                <tr>
                  <th className="col-no">No</th>
                  <th className="col-thumb">
                    <span className="visually-hidden">Image</span>
                  </th>
                  <th>Name</th>
                  <th>Category</th>
                  <th className="col-price text-end">Price</th>
                  <th className="col-status">Availability</th>
                  <th className="col-actions text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((item, index) => (
                  <tr key={item.id}>
                    <td data-label="No">{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td data-label="">
                      <LogoImage src={item.image_url} className="thumb" fallback={<span className="thumb" aria-hidden="true"><ImageIcon size={20} /></span>} />
                    </td>
                    <td data-label="Name">
                      <span className="item-name">{item.name}</span>
                      {item.is_featured && (
                        <span className="app-badge app-badge-warning ms-2">
                          <Star size={13} aria-hidden="true" />
                          Recommended
                        </span>
                      )}
                    </td>
                    <td data-label="Category">{item.category?.name && <span className="app-badge app-badge-primary">{item.category.name}</span>}</td>
                    <td data-label="Price" className="text-end item-price">
                      {formatPrice(item.price, currency)}
                    </td>
                    <td data-label="Availability">
                      <ToggleSwitch
                        on={item.is_available}
                        labels={['Available', 'Unavailable']}
                        label={`Item ${item.name}`}
                        title={item.is_available ? 'Click to mark unavailable' : 'Click to mark available'}
                        disabled={!canUpdate || pendingIds.has(item.id)}
                        onClick={() => toggleAvailability(item)}
                      />
                    </td>
                    <td data-label="" className="text-end text-nowrap cell-actions">
                      <div className="d-inline-flex gap-2">
                        {canUpdate && <IconButton icon={Pencil} label={`Edit ${item.name}`} onClick={() => setDialog(item.id)} variant="outline-primary" />}
                        {canDelete && <IconButton
                          icon={Trash2}
                          label={`Delete ${item.name}`}
                          variant="outline-danger"
                          onClick={() => {
                            setDeleteError('');
                            setToDelete(item);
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

      {dialog && <ItemForm id={dialog === 'new' ? null : dialog} defaultCategoryId={singleCategoryId} onClose={closeDialog} onSaved={handleSaved} />}

      {toDelete && (
        <ConfirmModal title="Delete item" confirmLabel="Delete" danger busy={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          Delete <strong>{toDelete.name}</strong>? Its image will also be removed.
        </ConfirmModal>
      )}
    </div>
  );
}
