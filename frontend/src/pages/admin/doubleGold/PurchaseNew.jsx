import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, Navigate, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpDown, Image as ImageIcon, LayoutGrid, List, Minus, Plus, ShoppingBasket, Tags, Trash2, Truck } from 'lucide-react';
import { listCategories } from '../../../api/categories';
import { getItem, listItems } from '../../../api/items';
import { createPurchase, listSuppliers } from '../../../api/warehouse';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import useCurrency from '../../../hooks/useCurrency';
import useDebounce from '../../../hooks/useDebounce';
import useRolePath from '../../../hooks/useRolePath';
import { formatPrice } from '../../../utils/format';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import FilterBar from '../../../components/common/FilterBar';
import FormField from '../../../components/forms/FormField';
import LogoImage from '../../../components/common/LogoImage';
import PageHeader from '../../../components/common/PageHeader';
import Pagination from '../../../components/common/Pagination';
import { LoadingBlock } from '../../../components/common/Spinner';
import { newIdempotencyKey } from './cash';
import '../../../styles/sales.css';

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_SALES_PAGE_SIZE, 10) || 12;
const DEFAULT_SORT = 'name:asc';
const SORTS = [
  { value: 'name:asc', label: 'Name A–Z' },
  { value: 'stock_quantity:asc', label: 'Stock low–high' },
  { value: 'stock_quantity:desc', label: 'Stock high–low' },
  { value: 'updated_at:desc', label: 'Recently updated' },
];

const today = () => new Date().toISOString().slice(0, 10);

const toCents = (value) => {
  const match = /^\s*(\d{1,10})(?:\.(\d{1,2}))?\s*$/.exec(String(value ?? ''));
  return match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : null;
};

/** Record a purchase like a sale: pick items into a cart, choose the supplier, save. Stock rises on save. */
export default function PurchaseNew() {
  const toast = useToast();
  const navigate = useNavigate();
  const rolePath = useRolePath();
  const currency = useCurrency();
  const canInsert = useOutletContext()?.can(['warehouse_insert']);
  const [searchParams] = useSearchParams();
  const presetItemId = searchParams.get('item');

  const [compactLayout, setCompactLayout] = useState(() => window.matchMedia('(max-width: 991.98px)').matches);
  const [cartSlot, setCartSlot] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const cartPopupRef = useRef(null);

  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [productMeta, setProductMeta] = useState(null);
  const [productPage, setProductPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryIds, setCategoryIds] = useState([]);
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [view, setView] = useState('grid');
  const debouncedSearch = useDebounce(search, 250);
  const productRequestId = useRef(0);

  const [cart, setCart] = useState([]);
  const [form, setForm] = useState({ supplier_id: '', reference: '', purchased_at: today(), notes: '' });
  const [errors, setErrors] = useState({});
  const [checkoutError, setCheckoutError] = useState('');
  const [busy, setBusy] = useState(false);
  const requestKey = useRef(newIdempotencyKey());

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
    listCategories({ page: 1, per_page: 100, sort_by: 'sort_order' }).then((r) => setCategories(r.data)).catch(() => {});
    listSuppliers({ per_page: 100, is_active: 1, sort_by: 'name' }).then((r) => setSuppliers(r.data)).catch(() => {});
  }, []);

  // Opened from a Warehouse row ("Add Purchase"): start with that item in the cart.
  useEffect(() => {
    if (!presetItemId) return;
    getItem(presetItemId)
      .then((item) => setCart((current) => (current.some((l) => l.item.id === item.id) ? current : [...current, { item, quantity: 1, unit_cost: '' }])))
      .catch(() => {});
  }, [presetItemId]);

  const loadProducts = useCallback(async () => {
    const requestId = ++productRequestId.current;
    setLoading(true);
    setCatalogError('');
    try {
      const [sort_by, sort_dir] = sort.split(':');
      const result = await listItems({
        page: productPage,
        per_page: PAGE_SIZE,
        sort_by,
        sort_dir,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(categoryIds.length ? { category_ids: categoryIds } : {}),
      });
      if (requestId === productRequestId.current) {
        setProducts(result.data);
        setProductMeta(result.meta);
        setProductsLoaded(true);
      }
    } catch (err) {
      if (requestId === productRequestId.current) setCatalogError(parseApiError(err).message);
    } finally {
      if (requestId === productRequestId.current) setLoading(false);
    }
  }, [categoryIds, debouncedSearch, productPage, sort]);

  useEffect(() => {
    loadProducts();
    return () => { productRequestId.current += 1; };
  }, [loadProducts]);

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

  const submit = async () => {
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
      navigate(rolePath('/warehouse/purchases'));
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.errors || {});
      setCheckoutError(parsed.errors?.items?.[0] || (Object.keys(parsed.errors || {}).length > 0 ? '' : parsed.message));
    } finally {
      setBusy(false);
    }
  };

  if (!canInsert) {
    return <Navigate to={rolePath('/warehouse/purchases')} replace />;
  }
  if (loading && !productsLoaded) {
    return <LoadingBlock page />;
  }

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
      <div className="d-flex align-items-center gap-2 rounded-3 border px-3 py-2 mb-2 bg-body-tertiary">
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
        <EmptyState icon={ShoppingBasket} title="Cart is empty">Choose products to restock.</EmptyState>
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
              <button type="button" className="btn btn-primary w-100" disabled={busy} onClick={submit}>
                {busy ? 'Saving…' : 'Save purchase'}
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

  const inCart = (item) => cart.find((l) => l.item.id === item.id)?.quantity || 0;

  return (
    <div className="dg-sales">
      <div className="dg-sales-main">
        <PageHeader
          className="dg-sales-header"
          title="Add purchase"
          subtitle="Select products to restock, then choose the supplier and save."
          actions={(
            <div className="d-flex align-items-center gap-2">
              <div className="dg-view-toggle btn-group" role="group" aria-label="Product layout">
                <button type="button" className={`btn btn-ic fb-trigger ${view === 'grid' ? 'btn-primary' : 'btn-outline-secondary'}`} aria-pressed={view === 'grid'} aria-label="Grid view" title="Grid view" onClick={() => setView('grid')}>
                  <LayoutGrid size={18} aria-hidden="true" />
                  <span className="d-none d-sm-inline">Grid</span>
                </button>
                <button type="button" className={`btn btn-ic fb-trigger ${view === 'list' ? 'btn-primary' : 'btn-outline-secondary'}`} aria-pressed={view === 'list'} aria-label="List view" title="List view" onClick={() => setView('list')}>
                  <List size={18} aria-hidden="true" />
                  <span className="d-none d-sm-inline">List</span>
                </button>
              </div>
              <Link to={rolePath('/warehouse/purchases')} className="btn btn-ic btn-outline-secondary fb-trigger dg-history-btn" aria-label="Back to purchases" title="Back to purchases">
                <ArrowLeft size={18} aria-hidden="true" />
                <span className="d-none d-sm-inline">Purchases</span>
              </Link>
            </div>
          )}
        />
        <div className="dg-sales-sticky-filters">
          <FilterBar
            filters={[
              { key: 'search', label: 'Products', type: 'text', pinned: true, placeholder: 'Search products' },
              {
                key: 'categoryIds',
                label: 'Categories',
                icon: Tags,
                type: 'select',
                multiple: true,
                empty: [],
                options: [{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: String(c.id), label: c.name }))],
              },
              { key: 'sort', label: 'Sort by', icon: ArrowUpDown, type: 'select', empty: DEFAULT_SORT, options: SORTS },
            ]}
            values={{ search, categoryIds, sort }}
            onChange={(key, value) => {
              if (key === 'search') setSearch(value);
              else if (key === 'categoryIds') setCategoryIds(value);
              else if (key === 'sort') setSort(value);
              setProductPage(1);
            }}
          >
            {compactLayout && !cartSlot && cartMenu}
          </FilterBar>
          {compactLayout && cartSlot && createPortal(cartMenu, cartSlot)}
        </div>

        {catalogError && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={loadProducts}>Retry</button>}>{catalogError}</Alert>}

        {!loading && !catalogError && products.length === 0 ? (
          <EmptyState icon={ShoppingBasket} title="No products found">Try another search or category.</EmptyState>
        ) : products.length > 0 ? (
          view === 'list' ? (
            <div className="card">
              <div className="table-responsive">
                <table className="table app-table responsive-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th className="col-no">No</th>
                      <th className="col-thumb"><span className="visually-hidden">Image</span></th>
                      <th>Name</th>
                      <th>Category</th>
                      <th className="col-count text-end">In stock</th>
                      <th className="col-actions text-end">Add</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((item, index) => (
                      <tr key={item.id}>
                        <td data-label="No">{(productPage - 1) * PAGE_SIZE + index + 1}</td>
                        <td data-label="">
                          <LogoImage src={item.image_url} className="thumb" fallback={<span className="thumb" aria-hidden="true"><ImageIcon size={20} /></span>} />
                        </td>
                        <td data-label="Name"><span className="fw-semibold">{item.name}</span></td>
                        <td data-label="Category">{item.category?.name || 'Uncategorized'}</td>
                        <td data-label="In stock" className="text-end">
                          <span className={`app-badge ${item.stock_quantity > 0 ? 'app-badge-success' : 'app-badge-muted'}`}>{item.stock_quantity}</span>
                        </td>
                        <td data-label="" className="text-end cell-actions">
                          <button type="button" className="dg-add-circle dg-add-inline" aria-label={`Add ${item.name} to purchase`} onClick={() => addToCart(item)}>
                            <Plus size={18} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="dg-product-grid">
              {products.map((item) => (
                <article className="dg-product-card card" key={item.id}>
                  <div className="dg-product-media">
                    <LogoImage src={item.image_url} className="dg-product-image" fallback={<div className="dg-product-image dg-product-placeholder" aria-hidden="true"><ImageIcon size={28} /></div>} />
                    <button type="button" className="dg-add-circle" aria-label={`Add ${item.name} to purchase`} onClick={() => addToCart(item)}>
                      <Plus size={18} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="dg-product-body">
                    <div className="dg-product-meta">{item.category?.name || 'Uncategorized'}</div>
                    <h2 className="dg-product-name">{item.name}</h2>
                    <div className="dg-product-footer">
                      <span className={`app-badge ${item.stock_quantity > 0 ? 'app-badge-success' : 'app-badge-muted'}`}>{item.stock_quantity > 0 ? `${item.stock_quantity} in stock` : 'Out of stock'}</span>
                      {inCart(item) > 0 && <span className="text-secondary small">{inCart(item)} added</span>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : null}
        <Pagination meta={productMeta} onPage={setProductPage} />
      </div>

      {!compactLayout && cartPanel}
    </div>
  );
}
