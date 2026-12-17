import { useOutletContext } from 'react-router-dom';
import LogoImage from '../../../components/common/LogoImage';
import { useCallback, useEffect, useState } from 'react';
import { ArrowUpDown, Boxes, Image as ImageIcon, Minus, Package, Plus, ShoppingBasket, SlidersHorizontal, Tags, Warehouse as WarehouseIcon } from 'lucide-react';
import { listCategories } from '../../../api/categories';
import { adjustStock, listStock } from '../../../api/warehouse';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import useDebounce from '../../../hooks/useDebounce';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import EmptyState from '../../../components/common/EmptyState';
import IconButton from '../../../components/common/IconButton';
import FilterBar from '../../../components/common/FilterBar';
import PageHeader from '../../../components/common/PageHeader';
import Pagination from '../../../components/common/Pagination';
import FormField from '../../../components/forms/FormField';
import { LoadingBlock } from '../../../components/common/Spinner';
import PurchaseForm from './PurchaseForm';
import WarehouseTabs,{ WAREHOUSE_SUBTITLES } from './WarehouseTabs';

const DEFAULT_SORT = 'name:asc';
const SORTS = [
  { value: 'name:asc', label: 'Name A–Z' },
  { value: 'stock_quantity:asc', label: 'Stock low–high' },
  { value: 'stock_quantity:desc', label: 'Stock high–low' },
  { value: 'updated_at:desc', label: 'Recently updated' },
];
const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_WAREHOUSE_PAGE_SIZE, 10) || 10;

export default function Warehouse() {
  const toast = useToast();
  const canUpdate = useOutletContext()?.can(['warehouse_update']);
  const canInsert = useOutletContext()?.can(['warehouse_insert']);
  const [purchasingItemId, setPurchasingItemId] = useState(null);
  const [filters, setFilters] = useState({ search: '', category_ids: [], stock_status: '', sort: DEFAULT_SORT });
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [result, setResult] = useState({ data: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adjusting, setAdjusting] = useState(null);
  const [adjustChange, setAdjustChange] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustErrors, setAdjustErrors] = useState({});
  const [adjustError, setAdjustError] = useState('');
  const [adjustBusy, setAdjustBusy] = useState(false);
  const debouncedSearch = useDebounce(filters.search);
  const { category_ids: categoryIds, stock_status: stockStatus, sort } = filters;

  useEffect(() => {
    listCategories({ per_page: 100, sort_by: 'sort_order' })
      .then((r) => setCategories(r.data))
      .catch(() => {});
  }, []);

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
      if (stockStatus) {
        params.stock_status = stockStatus;
      }
      setResult(await listStock(params));
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, categoryIds, stockStatus, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdjust = (item) => {
    setAdjusting(item);
    setAdjustChange('');
    setAdjustNote('');
    setAdjustErrors({});
    setAdjustError('');
  };

  const stepAdjust = (delta) => {
    setAdjustChange(String((Number.parseInt(adjustChange, 10) || 0) + delta));
    setAdjustErrors((c) => ({ ...c, quantity_change: undefined }));
  };

  const submitAdjust = async () => {
    const change = Number(adjustChange);
    const errors = {};
    if (adjustChange.trim() === '' || !Number.isInteger(change) || change === 0) {
      errors.quantity_change = ['Enter a whole number, not zero. Negative removes stock.'];
    } else if (adjusting.stock_quantity + change < 0) {
      errors.quantity_change = [`Only ${adjusting.stock_quantity} in stock.`];
    }
    if (!adjustNote.trim()) {
      errors.note = ['Enter the reason for the adjustment.'];
    }
    setAdjustErrors(errors);
    setAdjustError('');
    if (Object.keys(errors).length > 0) {
      return;
    }
    setAdjustBusy(true);
    try {
      await adjustStock(adjusting.id, { quantity_change: change, note: adjustNote.trim() });
      toast.success(`Stock updated for ${adjusting.name}.`);
      setAdjusting(null);
      await load();
    } catch (err) {
      const parsed = parseApiError(err);
      setAdjustErrors(parsed.errors);
      setAdjustError(parsed.errors.items?.[0] || (Object.keys(parsed.errors).length > 0 ? '' : parsed.message));
    } finally {
      setAdjustBusy(false);
    }
  };

  const filtered = Boolean(debouncedSearch.trim() || categoryIds.length > 0 || stockStatus);

  return (
    <div className="dg-page">
      <PageHeader
        title="Warehouse"
        subtitle={WAREHOUSE_SUBTITLES.stock}
      />
      <WarehouseTabs />

      <FilterBar
        filters={[
          { key: 'search', label: 'Name', type: 'text', pinned: true, placeholder: 'Search by name' },
          { key: 'category_ids', label: 'Category', icon: Tags, type: 'select', multiple: true, options: [{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: String(c.id), label: c.name }))] },
          {
            key: 'stock_status',
            label: 'Stock',
            icon: Boxes,
            type: 'select',
            options: [
              { value: '', label: 'Any stock level' },
              { value: 'in_stock', label: 'In stock' },
              { value: 'out_of_stock', label: 'Out of stock' },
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
          <EmptyState icon={WarehouseIcon} title={filtered ? 'No matching items' : 'No items yet'}>
            {filtered ? 'Try changing or clearing the filters.' : 'Add items first, then record a purchase to stock them.'}
          </EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table app-table responsive-table align-middle mb-0">
              <thead>
                <tr>
                  <th className="col-no">No</th>
                  <th className="col-thumb"><span className="visually-hidden">Image</span></th>
                  <th>Name</th>
                  <th>Category</th>
                  <th className="col-count text-end">In stock</th>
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
                    <td data-label="Name"><span className="fw-semibold">{item.name}</span></td>
                    <td data-label="Category">{item.category?.name}</td>
                    <td data-label="In stock" className="text-end">
                      <span className={`app-badge ${item.stock_quantity > 0 ? 'app-badge-success' : 'app-badge-muted'}`}>
                        {item.stock_quantity > 0 ? item.stock_quantity : 'Out of stock'}
                      </span>
                    </td>
                    <td data-label="" className="text-end text-nowrap cell-actions">
                      <div className="d-inline-flex align-items-center gap-2">
                        {canInsert && (
                          <IconButton icon={ShoppingBasket} label={`Add Purchase for ${item.name}`} onClick={() => setPurchasingItemId(item.id)} variant="outline-success" />
                        )}
                        {canUpdate && (
                          <IconButton icon={SlidersHorizontal} label={`Adjust stock for ${item.name}`} onClick={() => openAdjust(item)} variant="outline-primary" />
                        )}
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

      {purchasingItemId && (
        <PurchaseForm
          initialItemId={purchasingItemId}
          onClose={() => setPurchasingItemId(null)}
          onSaved={() => {
            setPurchasingItemId(null);
            load();
          }}
        />
      )}

      {adjusting && (
        <FormDialog
          title="Adjust stock"
          submitting={adjustBusy}
          onSubmit={(e) => { e.preventDefault(); submitAdjust(); }}
          onClose={() => !adjustBusy && setAdjusting(null)}
        >
          {adjustError && <Alert>{adjustError}</Alert>}
          <div className="d-flex align-items-center justify-content-between gap-3 rounded-3 border px-3 py-2 mb-2 bg-body-tertiary">
            <span className="d-inline-flex align-items-center gap-2 text-secondary small">
              <Package size={16} aria-hidden="true" />
              Item
            </span>
            <span className="fw-semibold text-break text-end">{adjusting.name}</span>
          </div>
          <div className="d-flex align-items-center justify-content-between gap-3 rounded-3 border px-3 py-2 mb-3 bg-body-tertiary">
            <span className="d-inline-flex align-items-center gap-2 text-secondary small">
              <Boxes size={16} aria-hidden="true" />
              Current stock
            </span>
            <span className="fw-semibold text-end">{adjusting.stock_quantity} <span className="text-secondary fw-normal">Units</span></span>
          </div>
          <label className="form-label fw-semibold mb-1" htmlFor="quantity_change">Quantity adjustment</label>
          <div className="d-flex align-items-center gap-2">
            <button type="button" className="btn btn-outline-danger d-inline-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 40, height: 40 }} aria-label="Decrease quantity" onClick={() => stepAdjust(-1)}>
              <Minus size={18} aria-hidden="true" />
            </button>
            <input
              id="quantity_change"
              name="quantity_change"
              type="number"
              step="1"
              placeholder="0"
              className={`form-control text-center flex-grow-1${adjustErrors.quantity_change ? ' is-invalid' : ''}`}
              value={adjustChange}
              onChange={(e) => { setAdjustChange(e.target.value); setAdjustErrors((c) => ({ ...c, quantity_change: undefined })); }}
              required
            />
            <button type="button" className="btn btn-outline-success d-inline-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 40, height: 40 }} aria-label="Increase quantity" onClick={() => stepAdjust(1)}>
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
          {adjustErrors.quantity_change ? (
            <div className="text-danger small mt-1">{adjustErrors.quantity_change[0]}</div>
          ) : (
            <div className="small text-secondary mt-1">
              Use + to add stock, − to remove.
              {Number.isInteger(Number(adjustChange)) && adjustChange.trim() !== '' && Number(adjustChange) !== 0 && (
                <> New stock: <strong className="text-body">{adjusting.stock_quantity + Number(adjustChange)}</strong></>
              )}
            </div>
          )}
          <div className="mt-3">
            <FormField as="textarea" label="Reason" name="note" rows="2" placeholder="Why is the stock changing?" value={adjustNote} errors={adjustErrors} onChange={(e) => { setAdjustNote(e.target.value); setAdjustErrors((c) => ({ ...c, note: undefined })); }} required />
          </div>
        </FormDialog>
      )}
    </div>
  );
}
