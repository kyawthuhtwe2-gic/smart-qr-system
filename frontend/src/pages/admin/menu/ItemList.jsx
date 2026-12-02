import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Image as ImageIcon, Pencil, Plus, Star, Trash2, Package } from 'lucide-react';
import { listCategories } from '../../../api/categories';
import { parseApiError } from '../../../api/client';
import { deleteItem, listItems, setItemAvailability } from '../../../api/items';
import { useToast } from '../../../context/ToastContext';
import useCurrency from '../../../hooks/useCurrency';
import useDebounce from '../../../hooks/useDebounce';
import { formatPrice } from '../../../utils/format';
import Alert from '../../../components/common/Alert';
import ConfirmModal from '../../../components/common/ConfirmModal';
import EmptyState from '../../../components/common/EmptyState';
import IconButton from '../../../components/common/IconButton';
import { LoadingBlock } from '../../../components/common/Spinner';
import PageHeader from '../../../components/common/PageHeader';
import Pagination from '../../../components/common/Pagination';
import SearchInput from '../../../components/common/SearchInput';
import StatusBadge from '../../../components/common/StatusBadge';
import ItemForm from './ItemForm';

const SORTS = [
  { value: 'sort_order:asc', label: 'Item order' },
  { value: 'name:asc', label: 'Name A–Z' },
  { value: 'price:asc', label: 'Price low–high' },
  { value: 'price:desc', label: 'Price high–low' },
  { value: 'updated_at:desc', label: 'Recently updated' },
];

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_ITEMS_PAGE_SIZE, 10) || 6;

export default function ItemList() {
  const toast = useToast();
  const currency = useCurrency();
  const [searchParams, setSearchParams] = useSearchParams();
  // null = closed, 'new' = add dialog, otherwise the id being edited. `?new=1` (dashboard shortcut) opens add.
  const [dialog, setDialog] = useState(searchParams.get('new') ? 'new' : null);
  const [filters, setFilters] = useState({ search: '', category_id: searchParams.get('category_id') || '', is_available: '', is_featured: '', sort: 'sort_order:asc' });
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [result, setResult] = useState({ data: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const debouncedSearch = useDebounce(filters.search);

  useEffect(() => {
    listCategories({ per_page: 100, sort_by: 'sort_order' })
      .then((r) => setCategories(r.data))
      .catch(() => {});
  }, []);

  const { category_id: categoryId, is_available: isAvailable, is_featured: isFeatured, sort } = filters;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sort_by, sort_dir] = sort.split(':');
      const params = { page, per_page: PAGE_SIZE, sort_by, sort_dir };
      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }
      if (categoryId !== '') {
        params.category_id = categoryId;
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
  }, [page, debouncedSearch, categoryId, isAvailable, isFeatured, sort]);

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

  const setFilter = (name) => (e) => {
    setFilters({ ...filters, [name]: e.target.value });
    setPage(1);
  };

  const toggleAvailability = async (item) => {
    try {
      await setItemAvailability(item.id, !item.is_available);
      toast.success(`${item.name} is now ${item.is_available ? 'unavailable' : 'available'}.`);
      await load();
    } catch (err) {
      toast.error(parseApiError(err).message);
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

  const filtered = Boolean(debouncedSearch.trim() || categoryId || isAvailable || isFeatured);

  return (
    <div>
      {categoryId !== '' && (
        <Link to="/admin/categories" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          All categories
        </Link>
      )}
      <PageHeader
        title={categories.find((c) => String(c.id) === String(categoryId))?.name || 'Items'}
        subtitle="Items, prices and availability. Changes appear to customers immediately."
        actions={
          <button type="button" className="btn btn-primary btn-ic" onClick={() => setDialog('new')}>
            <Plus size={17} aria-hidden="true" />
            Add item
          </button>
        }
      />

      <div className="card toolbar-card">
        <div className="row g-2">
          <div className="col-12 col-lg-3">
            <SearchInput value={filters.search} onChange={(v) => { setFilters({ ...filters, search: v }); setPage(1); }} placeholder="Search by name" />
          </div>
          <div className="col-6 col-lg-2">
            <select className="form-select" aria-label="Category" value={filters.category_id} onChange={setFilter('category_id')}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-lg-2">
            <select className="form-select" aria-label="Availability" value={filters.is_available} onChange={setFilter('is_available')}>
              <option value="">Any availability</option>
              <option value="1">Available</option>
              <option value="0">Unavailable</option>
            </select>
          </div>
          <div className="col-6 col-lg-2">
            <select className="form-select" aria-label="Featured" value={filters.is_featured} onChange={setFilter('is_featured')}>
              <option value="">Featured or not</option>
              <option value="1">Featured</option>
              <option value="0">Not featured</option>
            </select>
          </div>
          <div className="col-6 col-lg-3">
            <select className="form-select" aria-label="Sort" value={filters.sort} onChange={setFilter('sort')}>
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}

      <div className="card">
        {loading ? (
          <LoadingBlock />
        ) : result.data.length === 0 ? (
          <EmptyState
            icon={Package}
            title={filtered ? 'No matching items' : 'No items yet'}
            action={
              !filtered && (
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
            <table className="table app-table responsive-table align-middle mb-0">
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
                      {item.image_url ? (
                        <img src={item.image_url} alt="" className="thumb" />
                      ) : (
                        <span className="thumb" aria-hidden="true">
                          <ImageIcon size={20} />
                        </span>
                      )}
                    </td>
                    <td data-label="Name">
                      <span className="fw-semibold">{item.name}</span>
                      {item.is_featured && (
                        <span className="app-badge app-badge-warning ms-2">
                          <Star size={13} aria-hidden="true" />
                          Featured
                        </span>
                      )}
                    </td>
                    <td data-label="Category">{item.category?.name}</td>
                    <td data-label="Price" className="text-end">
                      {formatPrice(item.price, currency)}
                    </td>
                    <td data-label="Availability">
                      <StatusBadge on={item.is_available} labels={['Available', 'Unavailable']} onClick={() => toggleAvailability(item)} />
                    </td>
                    <td data-label="" className="text-end text-nowrap cell-actions">
                      <div className="d-inline-flex gap-2">
                        <IconButton icon={Pencil} label={`Edit ${item.name}`} onClick={() => setDialog(item.id)} variant="outline-primary" />
                        <IconButton
                          icon={Trash2}
                          label={`Delete ${item.name}`}
                          variant="outline-danger"
                          onClick={() => {
                            setDeleteError('');
                            setToDelete(item);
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

      {dialog && <ItemForm id={dialog === 'new' ? null : dialog} defaultCategoryId={categoryId} onClose={closeDialog} onSaved={handleSaved} />}

      {toDelete && (
        <ConfirmModal title="Delete item" confirmLabel="Delete" danger busy={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setToDelete(null)}>
          Delete <strong>{toDelete.name}</strong>? Its image will also be removed.
        </ConfirmModal>
      )}
    </div>
  );
}
