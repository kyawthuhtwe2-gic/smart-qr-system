import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowUpDown, Boxes, History, Image as ImageIcon, LayoutGrid, List, Minus, Package, Plus, ShoppingBasket, SlidersHorizontal, Tags, Trash2, Truck, Warehouse as WarehouseIcon } from 'lucide-react';
import LogoImage from '../../../components/common/LogoImage';
import { listCategories } from '../../../api/categories';
import { adjustStock, createPurchase, listStock, listSuppliers } from '../../../api/warehouse';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import useCurrency from '../../../hooks/useCurrency';
import useDebounce from '../../../hooks/useDebounce';
import useRolePath from '../../../hooks/useRolePath';
import { formatPrice } from '../../../utils/format';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import FilterBar from '../../../components/common/FilterBar';
import FormDialog from '../../../components/common/FormDialog';
import IconButton from '../../../components/common/IconButton';
import PageHeader from '../../../components/common/PageHeader';
import Pagination from '../../../components/common/Pagination';
import FormField from '../../../components/forms/FormField';
import { LoadingBlock } from '../../../components/common/Spinner';
import { newIdempotencyKey } from './cash';
import { WAREHOUSE_SUBTITLES } from './warehouseSubtitles';
import '../../../styles/sales.css';

const DEFAULT_SORT = 'name:asc';
const SORTS = [
  { value: 'name:asc', label: 'Name Aâ€“Z' },
  { value: 'stock_quantity:asc', label: 'Stock lowâ€“high' },
  { value: 'stock_quantity:desc', label: 'Stock highâ€“low' },
  { value: 'updated_at:desc', label: 'Recently updated' },
];
const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_WAREHOUSE_PAGE_SIZE, 10) || 10;
const VIEW_STORAGE_KEY = 'warehouse:view';

const readStoredView = () => {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
};

const today = () => new Date().toISOString().slice(0, 10);

const toCents = (value) => {
  const match = /^\s*(\d{1,10})(?:\.(\d{1,2}))?\s*$/.exec(String(value ?? ''));
  return match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : null;
};

/** Stock levels plus a purchase cart: add items to restock, pick the supplier, save. */
export default function Warehouse() {
  const toast = useToast();
  const currency = useCurrency();
  const rolePath = useRolePath();
  const canUpdate = useOutletContext()?.can(['warehouse_update']);
  const canInsert = useOutletContext()?.can(['warehouse_insert']);

  const [compactLayout, setCompactLayout] = useState(() => window.matchMedia('(max-width: 991.98px)').matches);
  const [cartSlot, setCartSlot] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const cartPopupRef = useRef(null);

  const [filters, setFilters] = useState({ search: '', category_ids: [], stock_status: '', sort: DEFAULT_SORT });
  const [view, setView] = useState(readStoredView);
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [result, setResult] = useState({ data: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const debouncedSearch = useDebounce(filters.search);
  const { category_ids: categoryIds, stock_status: stockStatus, sort } = filters;

  const [cart, setCart] = useState([]);
  const [form, setForm] = useState({ supplier_id: '', reference: '', purchased_at: today(), notes: '' });
  const [errors, setErrors] = useState({});
  const [checkoutError, setCheckoutError] = useState('');
  const [busy, setBusy] = useState(false);
  const requestKey = useRef(newIdempotencyKey());

  const [adjusting, setAdjusting] = useState(null);
  const [adjustChange, setAdjustChange] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustErrors, setAdjustErrors] = useState({});
  const [adjustError, setAdjustError] = useState('');
  const [adjustBusy, setAdjustBusy] = useState(false);

  useEffect(() => setCartSlot(document.getElementById('topbar-cart-slot')), []);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 991.98px)');
    const onChange = (event) => setCompactLayout(event.matches);
    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!cartOpen) return undefined;
    const onPointerDown = (event) => !cartPopupRef.current?.contains(event.target) && setCartOpen(false);
    const onKeyDown = (event) => event.key === 'Escape' && setCartOpen(false);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [cartOpen]);

  useEffect(() => {
    listCategories({ per_page: 100, sort_by: 'sort_order' })
      .then((r) => setCategories(r.data))
      .catch(() => {});
    if (canInsert) {
      listSuppliers({ per_page: 100, is_active: 1, sort_by: 'name' })
        .then((r) => setSuppliers(r.data))
        .catch(() => {});
    }
  }, [canInsert]);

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

  const changeView = (nextView) => {
    setView(nextView);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, nextView);
    } catch {
      // Storage unavailable: the choice just lasts for this visit.
    }
  };

  // ---- Purchase cart ----
  const touch = () => { requestKey.current = newIdempotencyKey(); };

  const addToCart = (item) => {
    touch();
    setCart((current) => {
      const existing = current.find((l) => l.item.id === item.id);
      if (existing) return current.map((l) => (l.item.id === item.id ? { ...l, quantity: l.quantity + 1 } : l));
      return [...current, { item, quantity: 1, unit_cost: '' }];
    });
  };

  const changeLine = (itemId, changes) => {
    touch();
    setCart((current) => current.map((l) => (l.item.id === itemId ? { ...l, ...changes } : l)).filter((l) => l.quantity > 0));
  };

  const changeForm = (e) => {
    touch();
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setErrors((c) => ({ ...c, [e.target.name]: undefined }));
  };

  const totalCents = useMemo(() => cart.reduce((sum, l) => {
    const cost = toCents(l.unit_cost);
    return cost === null ? sum : sum + cost * l.quantity;
  }, 0), [cart]);
  const cartQuantity = cart.reduce((q, l) => q + l.quantity, 0);
  const inCart = (item) => cart.find((l) => l.item.id === item.id)?.quantity || 0;

  const submitPurchase = async () => {
    setCheckoutError('');
    const fieldErrors = {};
    if (!form.supplier_id) fieldErrors.supplier_id = ['Choose a supplier.'];
    if (!form.purchased_at) fieldErrors.purchased_at = ['Choose the purchase date.'];
    setErrors(fieldErrors);
    if (cart.length === 0) {
      setCheckoutError('Add at least one item.');
      return;
    }
    if (cart.some((l) => !(l.quantity > 0) || toCents(l.unit_cost) === null)) {
      setCheckoutError('Each item needs a quantity above zero and a valid unit cost.');
      return;
    }
    if (Object.keys(fieldErrors).length > 0) return;

    setBusy(true);
    try {
      await createPurchase({
        idempotency_key: requestKey.current,
        supplier_id: Number(form.supplier_id),
        reference: form.reference || undefined,
        purchased_at: form.purchased_at,
        notes: form.notes || undefined,
        items: cart.map((l) => ({ item_id: l.item.id, quantity: l.quantity, unit_cost: l.unit_cost })),
      });
      toast.success('Purchase recorded. Stock updated.');
      setCart([]);
      setForm({ supplier_id: '', reference: '', purchased_at: today(), notes: '' });
      setCartOpen(false);
      requestKey.current = newIdempotencyKey();
      await load();
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.errors || {});
      setCheckoutError(parsed.errors?.items?.[0] || (Object.keys(parsed.errors || {}).length > 0 ? '' : parsed.message));
    } finally {
      setBusy(false);
    }
  };

  // ---- Stock adjustment ----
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
    const adjustFieldErrors = {};
    if (adjustChange.trim() === '' || !Number.isInteger(change) || change === 0) {
      adjustFieldErrors.quantity_change = ['Enter a whole number, not zero. Negative removes stock.'];
    } else if (adjusting.stock_quantity + change < 0) {
      adjustFieldErrors.quantity_change = [`Only ${adjusting.stock_quantity} in stock.`];
    }
    if (!adjustNote.trim()) {
      adjustFieldErrors.note = ['Enter the reason for the adjustment.'];
    }
    setAdjustErrors(adjustFieldErrors);
    setAdjustError('');
    if (Object.keys(adjustFieldErrors).length > 0) {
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
  const showCart = canInsert;

  const rowActions = (item) => (
    <div className="d-inline-flex align-items-center gap-2">
      {canInsert && (
        <button type="button" className="dg-add-circle dg-add-inline" aria-label={`Add ${item.name} to purchase`} title="Add to purchase" onClick={() => addToCart(item)}>
          <Plus size={18} aria-hidden="true" />
        </button>
      )}
      {canUpdate && (
        <IconButton icon={SlidersHorizontal} label={`Adjust stock for ${item.name}`} onClick={() => openAdjust(item)} variant="outline-primary" />
      )}
    </div>
  );

  const cartPanel = (
    <aside
      id="purchase-cart-panel"
      className={`dg-cart card${compactLayout ? ' dg-cart-popover' : ''}`}
      role={compactLayout ? 'dialog' : undefined}
      aria-label="Purchase cart"
    >
      <div className="dg-cart-heading">
        <div>
          <h2><ShoppingBasket size={19} aria-hidden="true" /> Purchase</h2>
          <p>{cart.length} product{cart.length === 1 ? '' : 's'}</p>
        </div>
        {cart.length > 0 && (
          <button type="button" className="btn btn-sm btn-outline-secondary btn-ic" aria-label="Clear cart" title="Clear cart" onClick={() => { touch(); setCart([]); }}>
            <Trash2 size={14} aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}
      </div>

      <h3 className="dg-cart-section-subtitle">Supplier</h3>
      <div className="d-flex align-items-stretch gap-2 mb-2">
        <div className="d-flex align-items-center gap-2 rounded-3 border px-3 py-2 bg-body-tertiary flex-grow-1 min-w-0">
          <Truck size={16} className="text-secondary flex-shrink-0" aria-hidden="true" />
          <select
            className={`form-select form-select-sm border-0 bg-transparent fw-semibold shadow-none${errors.supplier_id ? ' is-invalid' : ''}`}
            name="supplier_id"
            aria-label="Supplier"
            value={form.supplier_id}
            onChange={changeForm}
          >
            <option value="">Select a supplier</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <Link to={rolePath('/suppliers')} className="btn btn-outline-secondary btn-ic flex-shrink-0" aria-label="Manage suppliers" title="Manage suppliers">
          <Truck size={16} aria-hidden="true" />
          Supplier
        </Link>
      </div>
      {errors.supplier_id && <div className="text-danger small mb-2">{errors.supplier_id[0]}</div>}
      <div className="row g-2 mb-3">
        <div className="col-6">
          <FormField label="Date" name="purchased_at" type="date" max={today()} value={form.purchased_at} onChange={changeForm} errors={errors} />
        </div>
        <div className="col-6">
          <FormField label="Reference" name="reference" value={form.reference} onChange={changeForm} errors={errors} placeholder="Invoice no." />
        </div>
      </div>

      {cart.length === 0 ? (
        <EmptyState icon={ShoppingBasket} title="Cart is empty">Press + on an item to restock it.</EmptyState>
      ) : (
        <>
          <h3 className="dg-cart-section-subtitle">Purchase Items</h3>
          <div className="dg-cart-items">
            {cart.map((line) => {
              const cost = toCents(line.unit_cost);
              return (
                <div className="dg-cart-line" key={line.item.id}>
                  <div className="dg-cart-line-info">
                    <strong>{line.item.name}</strong>
                    <span>{line.item.stock_quantity} in stock</span>
                    <input
                      className="form-control form-control-sm"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Unit cost"
                      aria-label={`Unit cost for ${line.item.name}`}
                      value={line.unit_cost}
                      onChange={(e) => changeLine(line.item.id, { unit_cost: e.target.value })}
                    />
                    {cost !== null && <span className="dg-cart-line-total">{formatPrice(((cost * line.quantity) / 100).toFixed(2), currency)}</span>}
                  </div>
                  <div className="dg-quantity-controls">
                    <button type="button" className="btn btn-sm btn-outline-secondary" aria-label={`Decrease ${line.item.name}`} onClick={() => changeLine(line.item.id, { quantity: line.quantity - 1 })}><Minus size={14} /></button>
                    <span aria-label={`${line.quantity} in cart`}>{line.quantity}</span>
                    <button type="button" className="btn btn-sm btn-outline-secondary" aria-label={`Increase ${line.item.name}`} onClick={() => changeLine(line.item.id, { quantity: line.quantity + 1 })}><Plus size={14} /></button>
                    <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Remove ${line.item.name}`} onClick={() => changeLine(line.item.id, { quantity: 0 })}><Trash2 size={14} /></button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="dg-server-totals" aria-label="Purchase totals">
            <h3 className="dg-cart-section-subtitle">Purchase Summary</h3>
            <div className="dg-total-row"><span>Units</span><strong>{cartQuantity}</strong></div>
            <div className="dg-total-row grand"><span>Total cost</span><strong>{formatPrice((totalCents / 100).toFixed(2), currency)}</strong></div>
          </div>

          <div className="dg-cash-entry">
            <FormField as="textarea" label="Notes" name="notes" rows="2" value={form.notes} onChange={changeForm} errors={errors} />
            {checkoutError && <Alert>{checkoutError}</Alert>}
            <div className="dg-cart-summary">
              <button type="button" className="btn btn-primary w-100" disabled={busy} onClick={submitPurchase}>
                {busy ? 'Savingâ€¦' : 'Save purchase'}
              </button>
            </div>
          </div>
        </>
      )}
    </aside>
  );

  const cartMenu = (
    <div className="dg-cart-menu" ref={cartPopupRef}>
      <button
        type="button"
        className="btn btn-outline-secondary dg-cart-trigger"
        aria-label={`Open purchase cart with ${cartQuantity} unit${cartQuantity === 1 ? '' : 's'}`}
        aria-haspopup="dialog"
        aria-expanded={cartOpen}
        aria-controls="purchase-cart-panel"
        onClick={() => setCartOpen((c) => !c)}
      >
        <ShoppingBasket size={19} aria-hidden="true" />
        {cartQuantity > 0 && <span className="dg-cart-count">{cartQuantity}</span>}
      </button>
      {cartOpen && cartPanel}
    </div>
  );

  return (
    <div className="dg-sales" style={showCart ? undefined : { gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <div className="dg-sales-main">
        <PageHeader
          className="dg-sales-header"
          title="Warehouse"
          subtitle={WAREHOUSE_SUBTITLES.stock}
          actions={(
            <div className="d-flex align-items-center gap-2">
              <div className="dg-view-toggle btn-group" role="group" aria-label="Item layout">
                <button type="button" className={`btn btn-ic fb-trigger ${view === 'grid' ? 'btn-primary' : 'btn-outline-secondary'}`} aria-pressed={view === 'grid'} aria-label="Grid view" title="Grid view" onClick={() => changeView('grid')}>
                  <LayoutGrid size={18} aria-hidden="true" />
                  <span className="d-none d-sm-inline">Grid</span>
                </button>
                <button type="button" className={`btn btn-ic fb-trigger ${view === 'list' ? 'btn-primary' : 'btn-outline-secondary'}`} aria-pressed={view === 'list'} aria-label="List view" title="List view" onClick={() => changeView('list')}>
                  <List size={18} aria-hidden="true" />
                  <span className="d-none d-sm-inline">List</span>
                </button>
              </div>
              <Link to={rolePath('/warehouse/purchases')} className="btn btn-ic btn-outline-secondary fb-trigger dg-history-btn" aria-label="Purchase history" title="Purchase history">
                <History size={18} aria-hidden="true" />
                <span className="d-none d-sm-inline">History</span>
              </Link>
            </div>
          )}
        />
        <div className="dg-sales-sticky-filters">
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
          >
            {showCart && compactLayout && !cartSlot && cartMenu}
          </FilterBar>
          {showCart && compactLayout && cartSlot && createPortal(cartMenu, cartSlot)}
        </div>

        {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={load}>Retry</button>}>{error}</Alert>}

        {loading && result.data.length === 0 ? (
          <LoadingBlock />
        ) : result.data.length === 0 ? (
          <div className="card">
            <EmptyState icon={WarehouseIcon} title={filtered ? 'No matching items' : 'No items yet'}>
              {filtered ? 'Try changing or clearing the filters.' : 'Add items first, then record a purchase to stock them.'}
            </EmptyState>
          </div>
        ) : view === 'grid' ? (
          <div className="dg-product-grid">
            {result.data.map((item) => (
              <article className="dg-product-card card" key={item.id}>
                <div className="dg-product-media">
                  <LogoImage src={item.image_url} className="dg-product-image" fallback={<div className="dg-product-image dg-product-placeholder" aria-hidden="true"><ImageIcon size={28} /></div>} />
                  {canInsert && (
                    <button type="button" className="dg-add-circle" aria-label={`Add ${item.name} to purchase`} onClick={() => addToCart(item)}>
                      <Plus size={18} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <div className="dg-product-body">
                  <div className="dg-product-meta">{item.category?.name || 'Uncategorized'}</div>
                  <h2 className="dg-product-name">{item.name}</h2>
                  <div className="dg-product-footer">
                    <span className={`app-badge ${item.stock_quantity > 0 ? 'app-badge-success' : 'app-badge-muted'}`}>{item.stock_quantity > 0 ? `${item.stock_quantity} in stock` : 'Out of stock'}</span>
                    {canUpdate && <IconButton icon={SlidersHorizontal} label={`Adjust stock for ${item.name}`} onClick={() => openAdjust(item)} variant="outline-primary" />}
                  </div>
                  {inCart(item) > 0 && <div className="text-secondary small mt-1">{inCart(item)} in purchase</div>}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="card" aria-busy={loading}>
            <div className="table-responsive">
              <table className="table app-table wh-table responsive-table align-middle mb-0">
                <thead>
                  <tr>
                    <th className="col-no">No</th>
                    <th className="col-thumb"><span className="visually-hidden">Image</span></th>
                    <th>Name</th>
                    <th className="wh-col-category">Category</th>
                    <th className="wh-col-stock text-end">In stock</th>
                    <th className="wh-col-actions text-end">Actions</th>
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
                      <td data-label="" className="text-end text-nowrap cell-actions">{rowActions(item)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <Pagination meta={result.meta} onPage={setPage} />
      </div>

      {showCart && !compactLayout && cartPanel}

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
              Use + to add stock, âˆ’ to remove.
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
