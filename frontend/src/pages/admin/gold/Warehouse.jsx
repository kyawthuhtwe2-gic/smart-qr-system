import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowUpDown, Boxes, Eye, History, Image as ImageIcon, LayoutGrid, List, Minus, Plus, ShoppingBasket, SlidersHorizontal, Tags, Trash2, Truck, Warehouse as WarehouseIcon } from 'lucide-react';
import LogoImage from '../../../components/common/LogoImage';
import { listCategories } from '../../../api/categories';
import { createAdjustment, createPurchase, listStock, listSuppliers } from '../../../api/warehouse';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import useCurrency from '../../../hooks/useCurrency';
import useDebounce from '../../../hooks/useDebounce';
import useRolePath from '../../../hooks/useRolePath';
import { formatPrice } from '../../../utils/format';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import FilterBar from '../../../components/common/FilterBar';
import PageHeader from '../../../components/common/PageHeader';
import Pagination from '../../../components/common/Pagination';
import FormField from '../../../components/forms/FormField';
import { LoadingBlock } from '../../../components/common/Spinner';
import ToggleSwitch from '../../../components/common/ToggleSwitch';
import { newIdempotencyKey } from './cash';
import { AdjustmentDetails, PurchaseDetails } from './WarehouseHistory';
import { WAREHOUSE_SUBTITLES } from './warehouseSubtitles';
import '../../../styles/sales.css';

const DEFAULT_SORT = 'name:asc';
const SORTS = [
  { value: 'name:asc', label: 'Name A–Z' },
  { value: 'stock_quantity:asc', label: 'Stock low–high' },
  { value: 'stock_quantity:desc', label: 'Stock high–low' },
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
const itemName = (item) => item.name || item.item_name || 'Unnamed item';
const validQuantity = (value) => {
  const quantity = Number(value);
  return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 0;
};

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
  const [cartVisible, setCartVisible] = useState(false);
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
  const [completed, setCompleted] = useState(null);
  const [viewingPurchase, setViewingPurchase] = useState(null);
  const [viewingAdjustment, setViewingAdjustment] = useState(null);

  const canAdjust = canUpdate;
  const [mode, setMode] = useState(canInsert ? 'purchase' : 'adjust');
  const [adjustCart, setAdjustCart] = useState([]);
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustDate, setAdjustDate] = useState(today);
  const adjustKey = useRef(newIdempotencyKey());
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
    setCartVisible(true);
    setCartOpen(true);
    setCart((current) => {
      const existing = current.find((l) => l.item.id === item.id);
      if (existing) return current.map((l) => (
        l.item.id === item.id ? { ...l, quantity: validQuantity(l.quantity) + 1 } : l
      ));
      return [...current, { item, quantity: 1, unit_cost: item.last_unit_cost ?? '' }];
    });
  };

  const changeLine = (itemId, changes) => {
    touch();
    setCart((current) => current.map((l) => (l.item.id === itemId ? { ...l, ...changes } : l)));
  };

  const stepPurchaseQuantity = (itemId, delta) => {
    touch();
    setCart((current) => current.flatMap((line) => {
      if (line.item.id !== itemId) return [line];
      const quantity = validQuantity(line.quantity) + delta;
      return quantity > 0 ? [{ ...line, quantity }] : [];
    }));
  };

  const removePurchaseLine = (itemId) => {
    touch();
    setCart((current) => current.filter((line) => line.item.id !== itemId));
  };

  const changeForm = (e) => {
    touch();
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setErrors((c) => ({ ...c, [e.target.name]: undefined }));
  };

  const totalCents = useMemo(() => cart.reduce((sum, l) => {
    const cost = toCents(l.unit_cost);
    return cost === null ? sum : sum + cost * validQuantity(l.quantity);
  }, 0), [cart]);
  const cartQuantity = cart.reduce((quantity, line) => quantity + validQuantity(line.quantity), 0);
  const inCart = (item) => validQuantity(cart.find((l) => l.item.id === item.id)?.quantity);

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
    if (cart.some((l) => validQuantity(l.quantity) === 0 || toCents(l.unit_cost) === null)) {
      setCheckoutError('Each item needs a quantity above zero and a valid unit cost.');
      return;
    }
    if (Object.keys(fieldErrors).length > 0) return;

    setBusy(true);
    try {
      const purchase = await createPurchase({
        idempotency_key: requestKey.current,
        supplier_id: Number(form.supplier_id),
        reference: form.reference || undefined,
        purchased_at: form.purchased_at,
        notes: form.notes || undefined,
        items: cart.map((l) => ({ item_id: l.item.id, quantity: validQuantity(l.quantity), unit_cost: l.unit_cost })),
      });
      toast.success('Purchase recorded. Stock updated.');
      setCompleted({ type: 'purchase', record: purchase });
      setCart([]);
      setForm({ supplier_id: '', reference: '', purchased_at: today(), notes: '' });
      setErrors({});
      setCheckoutError('');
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

  // ---- Stock adjustment cart ----
  const touchAdjust = () => { adjustKey.current = newIdempotencyKey(); };

  const addToAdjust = (item) => {
    touchAdjust();
    setCartVisible(true);
    setCartOpen(true);
    setAdjustCart((current) => {
      const existing = current.find((l) => l.item.id === item.id);
      if (existing) {
        return current.map((l) => (l.item.id === item.id ? { ...l, change: String((Number.parseInt(l.change, 10) || 0) + 1) } : l));
      }
      return [...current, { item, change: '1' }];
    });
  };

  const changeAdjustLine = (itemId, change) => {
    touchAdjust();
    setAdjustCart((current) => current.map((l) => (l.item.id === itemId ? { ...l, change } : l)));
  };

  const stepAdjustLine = (itemId, delta) => {
    touchAdjust();
    setAdjustCart((current) => current.map((l) => (l.item.id === itemId ? { ...l, change: String((Number.parseInt(l.change, 10) || 0) + delta) } : l)));
  };

  const removeAdjustLine = (itemId) => {
    touchAdjust();
    setAdjustCart((current) => current.filter((l) => l.item.id !== itemId));
  };

  const submitAdjustments = async () => {
    setAdjustError('');
    setAdjustErrors({});
    if (adjustCart.length === 0) {
      setAdjustError('Add at least one item.');
      return;
    }
    const invalid = adjustCart.find((l) => {
      const change = Number(l.change);
      return l.change.trim() === '' || !Number.isInteger(change) || change === 0;
    });
    if (invalid) {
      setAdjustError(`Enter a whole number, not zero, for ${invalid.item.name}. Negative removes stock.`);
      return;
    }
    const tooLow = adjustCart.find((l) => l.item.stock_quantity + Number(l.change) < 0);
    if (tooLow) {
      setAdjustError(`Only ${tooLow.item.stock_quantity} of ${tooLow.item.name} in stock.`);
      return;
    }
    if (!adjustNote.trim()) {
      setAdjustErrors({ note: ['Enter the reason for the adjustment.'] });
      return;
    }

    if (!adjustDate) {
      setAdjustErrors({ adjusted_at: ['Choose the adjustment date.'] });
      return;
    }

    setAdjustBusy(true);
    try {
      const adjustment = await createAdjustment({
        idempotency_key: adjustKey.current,
        adjusted_at: adjustDate,
        reason: adjustNote.trim(),
        items: adjustCart.map((l) => ({ item_id: l.item.id, quantity_change: Number(l.change) })),
      });
      toast.success('Stock adjustment recorded. Stock updated.');
      setCompleted({ type: 'adjustment', record: adjustment });
      setAdjustCart([]);
      setAdjustNote('');
      setAdjustDate(today());
      setAdjustErrors({});
      setAdjustError('');
      adjustKey.current = newIdempotencyKey();
      await load();
    } catch (err) {
      const parsed = parseApiError(err);
      setAdjustErrors({ note: parsed.errors?.reason, adjusted_at: parsed.errors?.adjusted_at });
      setAdjustError(parsed.errors?.items?.[0] || (Object.keys(parsed.errors || {}).length > 0 ? '' : parsed.message));
    } finally {
      setAdjustBusy(false);
    }
  };

  const modeCanAdd = mode === 'purchase' ? canInsert : canAdjust;
  const addItem = (item) => {
    if (completed) return;
    const normalizedItem = { ...item, name: itemName(item) };
    if (mode === 'purchase') addToCart(normalizedItem);
    else addToAdjust(normalizedItem);
  };
  const filtered = Boolean(debouncedSearch.trim() || categoryIds.length > 0 || stockStatus);
  const showCart = canInsert || canAdjust;

  const canAdd = modeCanAdd;
  const rowActions = (item) => canAdd && (
    <button type="button" className="dg-add-circle dg-add-inline" aria-label={`Add ${itemName(item)} to ${mode === 'purchase' ? 'purchase' : 'adjustment'}`} title={mode === 'purchase' ? 'Add to purchase' : 'Add to adjustment'} onClick={() => addItem(item)} disabled={Boolean(completed)}>
      <Plus size={18} aria-hidden="true" />
    </button>
  );
  const isAdjust = mode === 'adjust';
  const clearCart = () => {
    if (isAdjust) {
      setAdjustCart([]);
    } else {
      touch();
      setCart([]);
    }
  };
  const lineCount = isAdjust ? adjustCart.length : cart.length;
  const cartUnitCount = isAdjust ? adjustCart.length : cartQuantity;

  const onCartModeChange = (nextMode) => {
    setMode(nextMode);
  };

  const completedPurchaseItems = completed?.type === 'purchase' ? completed.record.items || [] : [];
  const completedPurchaseUnits = completedPurchaseItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  const startNewTransaction = (type) => {
    setMode(type === 'purchase' ? 'purchase' : 'adjust');
    setCompleted(null);
    setCartOpen(false);
    setCartVisible(false);
    setCart([]);
    setForm({ supplier_id: '', reference: '', purchased_at: today(), notes: '' });
    setErrors({});
    setCheckoutError('');
    setAdjustCart([]);
    setAdjustNote('');
    setAdjustDate(today());
    setAdjustErrors({});
    setAdjustError('');
    requestKey.current = newIdempotencyKey();
    adjustKey.current = newIdempotencyKey();
  };

  const cartPanel = (
    <aside
      id="purchase-cart-panel"
      className={`dg-cart card${compactLayout ? ' dg-cart-popover' : ''}`}
      role={compactLayout ? 'dialog' : undefined}
      aria-label={isAdjust ? 'Stock adjustment cart' : 'Purchase cart'}
    >
      <div className="dg-cart-heading">
        <div>
          <h2>{isAdjust ? <SlidersHorizontal size={19} aria-hidden="true" /> : <ShoppingBasket size={19} aria-hidden="true" />} {isAdjust ? 'Adjust stock' : 'Purchase'}</h2>
          <p>
            {completed
              ? `${completed.type === 'purchase' ? completedPurchaseUnits : (completed.record.items?.length ?? completed.record.items_count ?? 0)} ${completed.type === 'purchase' ? 'units' : 'items'} saved`
              : isAdjust
                ? `${lineCount} product${lineCount === 1 ? '' : 's'}`
                : `${cartQuantity} unit${cartQuantity === 1 ? '' : 's'}`}
          </p>
        </div>
        {!completed && lineCount > 0 && (
          <button type="button" className="btn btn-sm btn-outline-secondary btn-ic" aria-label="Clear cart" title="Clear cart" onClick={clearCart}>
            <Trash2 size={14} aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {completed ? (
        <div className="dg-complete" role="status">
          <h3>{completed.type === 'purchase' ? 'Purchase saved' : 'Adjustment saved'}</h3>
          <p>
            {completed.type === 'purchase'
              ? `Purchase #${completed.record.id} · ${completed.record.supplier_name || 'Supplier'}`
              : `Adjustment #${completed.record.id} · ${completed.record.adjusted_at}`}
          </p>
          <div className="dg-total-row">
            <span>{completed.type === 'purchase' ? 'Units' : 'Items adjusted'}</span>
            <strong>{completed.type === 'purchase' ? completedPurchaseUnits : (completed.record.items?.length ?? completed.record.items_count ?? 0)}</strong>
          </div>
          {completed.type === 'purchase' ? (
            <div className="dg-total-row grand">
              <span>Total cost</span>
              <strong>{formatPrice(completed.record.total_cost, currency)}</strong>
            </div>
          ) : (
            <>
              <p>{completed.record.reason}</p>
            </>
          )}
          <div className="dg-payment-actions mt-3">
            <button
              type="button"
              className="btn btn-outline-primary btn-ic"
              onClick={() => completed.type === 'purchase' ? setViewingPurchase(completed.record) : setViewingAdjustment(completed.record)}
            >
              <Eye size={16} aria-hidden="true" />
              View
            </button>
            <button type="button" className="btn btn-primary" onClick={() => startNewTransaction(completed.type)}>
              {completed.type === 'purchase' ? 'New purchase' : 'New adjustment'}
            </button>
          </div>
        </div>
      ) : (
      <>
      {canInsert && canAdjust ? (
        <fieldset className="dg-cart-mode mb-3">
          <legend className="visually-hidden">Cart type</legend>
          <div className="dg-cart-mode-options">
            <label className={`dg-cart-mode-option${mode === 'purchase' ? ' is-active' : ''}`}>
              <input
                type="radio"
                name="cart_mode"
                value="purchase"
                className="form-check-input"
                checked={mode === 'purchase'}
                onChange={() => onCartModeChange('purchase')}
              />
              <span>Purchase</span>
            </label>
            <label className={`dg-cart-mode-option${mode === 'adjust' ? ' is-active' : ''}`}>
              <input
                type="radio"
                name="cart_mode"
                value="adjust"
                className="form-check-input"
                checked={mode === 'adjust'}
                onChange={() => onCartModeChange('adjust')}
              />
              <span>Adjust stock</span>
            </label>
          </div>
        </fieldset>
      ) : null}

      {!isAdjust ? (
        <>
          <div className="dg-supplier-control d-flex align-items-stretch rounded-3 border bg-body-tertiary mb-2 overflow-hidden">
            <Link
              to={rolePath('/suppliers')}
              className="dg-supplier-link d-flex align-items-center gap-2 px-3 py-2 text-secondary text-decoration-none border-end flex-shrink-0"
              aria-label="Manage suppliers"
              title="Manage suppliers"
            >
              <Truck size={16} aria-hidden="true" />
              <span className="fw-semibold">Supplier</span>
            </Link>
            <div className="d-flex align-items-center flex-grow-1 min-w-0">
              <select
                className={`form-select form-select-sm border-0 bg-transparent fw-semibold shadow-none rounded-0${errors.supplier_id ? ' is-invalid' : ''}`}
                name="supplier_id"
                aria-label="Supplier"
                value={form.supplier_id}
                onChange={changeForm}
              >
                <option value="">Select a supplier</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          {errors.supplier_id && <div className="text-danger small mb-2">{errors.supplier_id[0]}</div>}
        </>
      ) : null}

      {isAdjust ? (
        <>
          <div className="mb-3">
            <FormField label="Date" name="adjusted_at" type="date" max={today()} value={adjustDate} onChange={(e) => { touchAdjust(); setAdjustDate(e.target.value); setAdjustErrors((c) => ({ ...c, adjusted_at: undefined })); }} errors={adjustErrors} />
          </div>
          {adjustCart.length === 0 ? (
            <EmptyState icon={SlidersHorizontal} title="Cart is empty">Press + on an item to change its stock.</EmptyState>
          ) : (
            <>
              <h3 className="dg-cart-section-subtitle">Adjust Items</h3>
              <div className="dg-cart-items">
                {adjustCart.map((line) => {
                  const change = Number(line.change);
                  const valid = line.change.trim() !== '' && Number.isInteger(change) && change !== 0;
                  return (
                    <div className="dg-cart-line" key={line.item.id}>
                      <div className="dg-cart-line-info">
                        <strong>{line.item.name}</strong>
                        <span>{line.item.stock_quantity} in stock{valid && <> → <strong className="text-body">{line.item.stock_quantity + change}</strong></>}</span>
                      </div>
                      <div className="dg-quantity-controls">
                        <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Remove 1 from ${line.item.name}`} onClick={() => stepAdjustLine(line.item.id, -1)}><Minus size={14} /></button>
                        <input
                          type="number"
                          step="1"
                          placeholder="0"
                          className="form-control form-control-sm text-center"
                          style={{ width: 64 }}
                          aria-label={`Quantity change for ${line.item.name}`}
                          value={line.change}
                          onChange={(e) => changeAdjustLine(line.item.id, e.target.value)}
                        />
                        <button type="button" className="btn btn-sm btn-outline-success" aria-label={`Add 1 to ${line.item.name}`} onClick={() => stepAdjustLine(line.item.id, 1)}><Plus size={14} /></button>
                        <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Remove ${line.item.name}`} onClick={() => removeAdjustLine(line.item.id)}><Trash2 size={14} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="dg-server-totals" aria-label="Adjustment totals">
                <h3 className="dg-cart-section-subtitle">Adjustment Summary</h3>
                <div className="dg-total-row"><span>Items</span><strong>{adjustCart.length}</strong></div>
              </div>

              <div className="dg-cash-entry">
                <FormField as="textarea" label="Reason" name="note" rows="2" placeholder="Why is the stock changing?" value={adjustNote} errors={adjustErrors} onChange={(e) => { touchAdjust(); setAdjustNote(e.target.value); setAdjustErrors((c) => ({ ...c, note: undefined })); }} required />
                {adjustError && <Alert>{adjustError}</Alert>}
                <div className="dg-cart-summary">
                  <button type="button" className="btn btn-primary w-100" disabled={adjustBusy} onClick={submitAdjustments}>
                    {adjustBusy ? 'Saving…' : 'Save adjustment'}
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      ) : (
        <>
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
              <h3 className="dg-cart-section-subtitle">Purchase Units</h3>
              <div className="dg-cart-items">
                {cart.map((line) => {
                  return (
                    <div className="dg-cart-line dg-purchase-cart-line" key={line.item.id}>
                      <div className="dg-cart-line-info">
                        <strong>{line.item.name}</strong>
                        <span>{line.item.stock_quantity} in stock</span>
                      </div>
                      <div className="dg-purchase-line-controls">
                        <input
                          className="form-control form-control-sm dg-purchase-cost-input"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Unit cost"
                          aria-label={`Unit cost for ${line.item.name}`}
                          value={line.unit_cost}
                          onChange={(e) => changeLine(line.item.id, { unit_cost: e.target.value })}
                        />
                        <div className="dg-quantity-controls">
                          <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Decrease ${line.item.name}`} onClick={() => stepPurchaseQuantity(line.item.id, -1)}><Minus size={14} /></button>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            className="form-control form-control-sm text-center"
                            style={{ width: 64 }}
                            aria-label={`Quantity for ${line.item.name}`}
                            value={line.quantity}
                            onChange={(e) => changeLine(line.item.id, { quantity: e.target.value })}
                          />
                          <button type="button" className="btn btn-sm btn-outline-success" aria-label={`Increase ${line.item.name}`} onClick={() => stepPurchaseQuantity(line.item.id, 1)}><Plus size={14} /></button>
                          <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Remove ${line.item.name}`} onClick={() => removePurchaseLine(line.item.id)}><Trash2 size={14} /></button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="dg-server-totals" aria-label="Purchase totals">
                <h3 className="dg-cart-section-subtitle">Purchase Summary</h3>
                <div className="dg-total-row"><span>Items</span><strong>{cartQuantity}</strong></div>
                <div className="dg-total-row grand"><span>Total cost</span><strong>{formatPrice((totalCents / 100).toFixed(2), currency)}</strong></div>
              </div>

              <div className="dg-cash-entry">
                <FormField as="textarea" label="Notes" name="notes" rows="2" value={form.notes} onChange={changeForm} errors={errors} />
                {checkoutError && <Alert>{checkoutError}</Alert>}
                <div className="dg-cart-summary">
                  <button type="button" className="btn btn-primary w-100" disabled={busy} onClick={submitPurchase}>
                    {busy ? 'Saving…' : 'Save purchase'}
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}
      </>
      )}
    </aside>
  );
  const cartMenu = (
    <div className="dg-cart-menu" ref={cartPopupRef}>
      <button
        type="button"
        className="btn btn-outline-secondary dg-cart-trigger"
        aria-label={isAdjust
          ? `Open cart with ${lineCount} product${lineCount === 1 ? '' : 's'}`
          : `Open cart with ${cartUnitCount} unit${cartUnitCount === 1 ? '' : 's'}`}
        aria-haspopup="dialog"
        aria-expanded={cartOpen}
        aria-controls="purchase-cart-panel"
        onClick={() => setCartOpen((c) => !c)}
      >
        <ShoppingBasket size={19} aria-hidden="true" />
        {cartUnitCount > 0 && <span className="dg-cart-count">{cartUnitCount}</span>}
      </button>
      {cartOpen && cartPanel}
    </div>
  );

  return (
    <div className="dg-sales" style={showCart && cartVisible ? undefined : { gridTemplateColumns: 'minmax(0, 1fr)' }}>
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
              <Link to={rolePath('/warehouse/history')} className="btn btn-ic btn-outline-secondary fb-trigger dg-history-btn" aria-label="Warehouse history" title="Warehouse history">
                <History size={18} aria-hidden="true" />
                <span className="d-none d-sm-inline">History</span>
              </Link>
              {showCart && (
                <ToggleSwitch
                  on={cartVisible}
                  label="Cart visibility"
                  title={cartVisible ? 'Hide cart' : 'Show cart'}
                  labels={['Shown', 'Hidden']}
                  onClick={() => setCartVisible((visible) => !visible)}
                />
              )}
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
                  {canAdd && (
                    <button type="button" className="dg-add-circle" aria-label={`Add ${itemName(item)} to cart`} onClick={() => addItem(item)} disabled={Boolean(completed)}>
                      <Plus size={18} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <div className="dg-product-body">
                  <div className="dg-product-meta">{item.category?.name || 'Uncategorized'}</div>
                  <h2 className="dg-product-name">{itemName(item)}</h2>
                  <div className="text-secondary small mt-1">
                    Price: {formatPrice(item.price, currency)}
                  </div>
                  <div className="text-secondary small mt-1">
                    Last purchase: {item.last_unit_cost == null ? '—' : formatPrice(item.last_unit_cost, currency)}
                  </div>
                  <div className="dg-product-footer">
                    <span className={`app-badge ${item.stock_quantity > 0 ? 'app-badge-success' : 'app-badge-muted'}`}>{item.stock_quantity > 0 ? `${item.stock_quantity} in stock` : 'Out of stock'}</span>
                  </div>
                  {mode === 'purchase' && inCart(item) > 0 && <div className="text-secondary small mt-1">{inCart(item)} in purchase</div>}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="card" aria-busy={loading}>
            <div className="table-responsive">
              <table className="table app-table responsive-table align-middle mb-0">
                <thead>
                  <tr>
                    <th className="col-no">No</th>
                    <th className="col-thumb"><span className="visually-hidden">Image</span></th>
                    <th>Name</th>
                    <th>Category</th>
                    <th className="col-price text-end">Price</th>
                    <th className="text-end">Last purchase</th>
                    <th className="col-count text-end">In Stock</th>
                    {canAdd && <th className="col-actions text-end">Add</th>}
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((item, index) => (
                    <tr key={item.id}>
                      <td data-label="No">{(page - 1) * PAGE_SIZE + index + 1}</td>
                      <td data-label="">
                        <LogoImage src={item.image_url} className="thumb" fallback={<span className="thumb" aria-hidden="true"><ImageIcon size={20} /></span>} />
                      </td>
                      <td data-label="Name"><span className="fw-semibold">{itemName(item)}</span></td>
                      <td data-label="Category">{item.category?.name || 'Uncategorized'}</td>
                      <td data-label="Price" className="text-end">{formatPrice(item.price, currency)}</td>
                      <td data-label="Last purchase" className="text-end text-nowrap">
                        {item.last_unit_cost == null ? '—' : formatPrice(item.last_unit_cost, currency)}
                      </td>
                      <td data-label="In Stock" className="text-end">
                        <span className={`app-badge ${item.stock_quantity > 0 ? 'app-badge-success' : 'app-badge-muted'}`}>{item.stock_quantity}</span>
                      </td>
                      {canAdd && <td data-label="" className="text-end cell-actions">{rowActions(item)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <Pagination meta={result.meta} onPage={setPage} />
      </div>

      {showCart && cartVisible && !compactLayout && cartPanel}
      {viewingPurchase && <PurchaseDetails purchase={viewingPurchase} currency={currency} onClose={() => setViewingPurchase(null)} />}
      {viewingAdjustment && <AdjustmentDetails adjustment={viewingAdjustment} onClose={() => setViewingAdjustment(null)} />}

    </div>
  );
}
