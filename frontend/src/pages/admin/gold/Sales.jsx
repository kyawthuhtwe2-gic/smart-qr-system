import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import LogoImage from '../../../components/common/LogoImage';
import { ArrowUpDown, Bell, Eye, EyeOff, Image as ImageIcon, History, LayoutGrid, List, Minus, Plus, ShoppingCart, Tags, Trash2, Printer } from 'lucide-react';
import { createPortal } from 'react-dom';
import useRolePath from '../../../hooks/useRolePath';
import { Link, useOutletContext } from 'react-router-dom';
import { listCategories } from '../../../api/categories';
import { parseApiError } from '../../../api/client';
import { createSale, getSalesConfig, issueInvoice, recordCashPayment } from '../../../api/sales';
import { listItems } from '../../../api/items';
import Alert from '../../../components/common/Alert';
import ConfirmModal from '../../../components/common/ConfirmModal';
import EmptyState from '../../../components/common/EmptyState';
import FormField from '../../../components/forms/FormField';
import PageHeader from '../../../components/common/PageHeader';
import FilterBar from '../../../components/common/FilterBar';
import Pagination from '../../../components/common/Pagination';
import { LoadingBlock } from '../../../components/common/Spinner';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import useCurrency from '../../../hooks/useCurrency';
import useDebounce from '../../../hooks/useDebounce';
import { formatPrice } from '../../../utils/format';
import InvoiceDialog from './InvoiceDialog';
import { changeDue, isCashSufficient, newIdempotencyKey, previewTotals } from './cash';
import '../../../styles/sales.css';

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_SALES_PAGE_SIZE, 10) || 12;

const SORTS = [
  { value: 'name:asc', label: 'Name A–Z' },
  { value: 'price:asc', label: 'Price low–high' },
  { value: 'price:desc', label: 'Price high–low' },
  { value: 'updated_at:desc', label: 'Recently updated' },
];

const DEFAULT_SORT = 'name:asc';
const VIEW_STORAGE_KEY = 'sales:view';

const formatTaxRate = (rate) => {
  if (rate === '') {
    return '';
  }

  const numericRate = Number(rate);
  return Number.isFinite(numericRate) ? numericRate : rate;
};

const readStoredView = () => {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
};

const isSellable = (item) => item.is_available && item.stock_quantity > 0;

export default function Sales() {
  const toast = useToast();
  const { user } = useAuth();
  const canInsert = useOutletContext()?.can(['sales_insert']);
  const canViewHistory = useOutletContext()?.can(['sales_history']);
  const rolePath = useRolePath();
  const currency = useCurrency();
  const [compactLayout, setCompactLayout] = useState(() => window.matchMedia('(max-width: 991.98px)').matches);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [productMeta, setProductMeta] = useState(null);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartVisible, setCartVisible] = useState(true);
  const [cartSlot, setCartSlot] = useState(null);
  const [search, setSearch] = useState('');
  const [categoryIds, setCategoryIds] = useState([]);
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [view, setView] = useState(readStoredView);
  const [onlyUnavailable, setOnlyUnavailable] = useState(false);
  const [invoiceId, setInvoiceId] = useState(null);
  const [unavailableCount, setUnavailableCount] = useState(0);
  const [productPage, setProductPage] = useState(1);
  const [defaultTaxRate, setDefaultTaxRate] = useState('');
  const [taxRate, setTaxRate] = useState('');
  const [taxRateFocused, setTaxRateFocused] = useState(false);
  const [taxRateLoading, setTaxRateLoading] = useState(true);
  const [taxRateError, setTaxRateError] = useState('');
  const [discountType, setDiscountType] = useState('none');
  const [discountValue, setDiscountValue] = useState('0');
  const [cashReceived, setCashReceived] = useState('');
  const [sale, setSale] = useState(null);
  const [confirmPayment, setConfirmPayment] = useState(false);
  const [completed, setCompleted] = useState(null);
  const [invoiceError, setInvoiceError] = useState('');
  const [loading, setLoading] = useState(true);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const cartPopupRef = useRef(null);
  const productRequestId = useRef(0);
  const categoryRequestId = useRef(0);
  const saleKey = useRef(newIdempotencyKey());
  const paymentKey = useRef(newIdempotencyKey());

  const loadSalesConfig = useCallback(async () => {
    setTaxRateLoading(true);
    setTaxRateError('');
    try {
      const config = await getSalesConfig();
      if (typeof config.tax_rate !== 'string' || config.tax_rate === '') {
        throw new Error('The server did not provide a default tax rate.');
      }
      setDefaultTaxRate(config.tax_rate);
      setTaxRate(config.tax_rate);
    } catch (requestError) {
      setTaxRateError(parseApiError(requestError).message);
    } finally {
      setTaxRateLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSalesConfig();
  }, [loadSalesConfig]);

  // Header slot (rendered by AdminLayout) that hosts the cart trigger on compact screens.
  useEffect(() => {
    setCartSlot(document.getElementById('topbar-cart-slot'));
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 991.98px)');
    const onChange = (event) => setCompactLayout(event.matches);
    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, []);

  const loadCategories = useCallback(async () => {
    const requestId = ++categoryRequestId.current;
    try {
      const result = await listCategories({ page: 1, per_page: PAGE_SIZE, sort_by: 'sort_order' });
      if (requestId === categoryRequestId.current) {
        setCategories(result.data);
        setCategoryError('');
      }
    } catch (requestError) {
      if (requestId === categoryRequestId.current) {
        setCategoryError(parseApiError(requestError).message);
      }
    }
  }, []);

  const loadProducts = useCallback(async () => {
    const requestId = ++productRequestId.current;
    setLoading(true);
    setError('');
    try {
      const [sort_by, sort_dir] = sort.split(':');
      const itemResult = await listItems({
        page: productPage,
        per_page: PAGE_SIZE,
        sort_by,
        sort_dir,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(categoryIds.length ? { category_ids: categoryIds } : {}),
        ...(onlyUnavailable ? { is_available: 0 } : {}),
      });
      if (requestId !== productRequestId.current) {
        return;
      }
      setProducts(itemResult.data);
      setProductMeta(itemResult.meta);
      setProductsLoaded(true);
      listItems({ page: 1, per_page: 1, is_available: 0 })
        .then((result) => setUnavailableCount(result.meta?.total ?? 0))
        .catch(() => {});
    } catch (requestError) {
      if (requestId === productRequestId.current) {
        setError(parseApiError(requestError).message);
      }
    } finally {
      if (requestId === productRequestId.current) {
        setLoading(false);
      }
    }
  }, [categoryIds, debouncedSearch, productPage, sort, onlyUnavailable]);

  useEffect(() => {
    loadCategories();
    return () => {
      categoryRequestId.current += 1;
    };
  }, [loadCategories]);

  useEffect(() => {
    loadProducts();
    return () => {
      productRequestId.current += 1;
    };
  }, [loadProducts]);

  useEffect(() => {
    if (!cartOpen) {
      return undefined;
    }

    const onPointerDown = (event) => {
      if (!cartPopupRef.current?.contains(event.target)) {
        setCartOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setCartOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [cartOpen]);

  const changeView = (nextView) => {
    setView(nextView);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, nextView);
    } catch {
      // Storage unavailable: the choice just lasts for this visit.
    }
  };

  const retryCatalog = () => {
    loadCategories();
    loadProducts();
  };
  const catalogError = error || categoryError;

  const cartItems = useMemo(() => {
    if (sale) {
      return sale.items.map((item) => ({
        id: item.item_id ?? `sale-item-${item.id}`,
        name: item.product_name,
        unitPrice: item.unit_price,
        quantity: item.quantity,
        lineTotal: item.line_total,
      }));
    }

    return cart.map(({ item, quantity }) => ({
      id: item.id,
      name: item.name,
      unitPrice: item.price,
      quantity,
      lineTotal: null,
    }));
  }, [cart, sale]);
  const cartItemsTotal = cart.reduce((total, { item, quantity }) => total + Math.round(Number(item.price) * 100) * quantity, 0) / 100;
  const preview = useMemo(
    () => previewTotals(cartItemsTotal.toFixed(2), { taxRate, discountType, discountValue: discountType === 'none' ? '0' : discountValue }),
    [cartItemsTotal, taxRate, discountType, discountValue],
  );
  const amountDue = sale ? sale.grand_total : preview?.grandTotal;
  const change = amountDue ? changeDue(cashReceived, amountDue) : null;
  const cartQuantity = cartItems.reduce((quantity, item) => quantity + Number(item.quantity || 0), 0);
  const searchPending = search.trim() !== debouncedSearch.trim();

  const addToCart = (item) => {
    if (!isSellable(item) || sale || completed) {
      return;
    }
    const inCart = cart.find((line) => line.item.id === item.id)?.quantity || 0;
    if (inCart >= item.stock_quantity) {
      toast.error(`Only ${item.stock_quantity} of ${item.name} in stock.`);
      return;
    }
    saleKey.current = newIdempotencyKey();
    setCart((current) => {
      const existing = current.find((line) => line.item.id === item.id);
      if (existing) {
        return current.map((line) => (line.item.id === item.id ? { ...line, quantity: line.quantity + 1 } : line));
      }

      return [...current, { item, quantity: 1 }];
    });
  };

  const startNewSale = () => {
    setCompleted(null);
    setCartOpen(false);
  };

  const updateQuantity = (itemId, quantity) => {
    const line = cart.find((l) => l.item.id === itemId);
    if (line && quantity > line.item.stock_quantity) {
      toast.error(`Only ${line.item.stock_quantity} of ${line.item.name} in stock.`);
      return;
    }
    saleKey.current = newIdempotencyKey();
    setCart((current) => current
      .map((line) => (line.item.id === itemId ? { ...line, quantity } : line))
      .filter((line) => line.quantity > 0));
  };

  const submitPayment = async () => {
    setBusy(true);
    setCheckoutError('');
    setInvoiceError('');
    try {
      let checkoutSale = sale;
      if (!checkoutSale) {
        checkoutSale = await createSale({
          idempotency_key: saleKey.current,
          items: cart.map(({ item, quantity }) => ({ item_id: item.id, quantity })),
          tax_rate: taxRate,
          discount_type: discountType,
          discount_value: discountType === 'none' ? '0' : discountValue,
        });
        setSale(checkoutSale);
      }

      if (!isCashSufficient(cashReceived, checkoutSale.grand_total)) {
        setCheckoutError(`Cash received must be at least ${formatPrice(checkoutSale.grand_total, currency)}.`);
        setConfirmPayment(false);
        return;
      }

      const payment = await recordCashPayment(checkoutSale.id, {
        idempotency_key: paymentKey.current,
        tendered_amount: cashReceived,
      });
      let invoice = null;
      let issuedInvoiceError = '';
      try {
        invoice = await issueInvoice(checkoutSale.id);
      } catch (requestError) {
        issuedInvoiceError = parseApiError(requestError).message;
        setInvoiceError(issuedInvoiceError);
      }
      setCompleted({ sale: checkoutSale, payment, invoice });
      setSale(null);
      setCart([]);
      setTaxRate(defaultTaxRate);
      setDiscountType('none');
      setDiscountValue('0');
      setConfirmPayment(false);
      saleKey.current = newIdempotencyKey();
      paymentKey.current = newIdempotencyKey();
      setCashReceived('');
      toast.success('Cash payment recorded.');
      loadProducts();
      if (issuedInvoiceError) {
        toast.error('Payment succeeded, but the invoice could not be issued.');
      }
    } catch (requestError) {
      const parsed = parseApiError(requestError);
      setCheckoutError(parsed.errors?.items?.[0] || parsed.message);
      loadProducts();
    } finally {
      setBusy(false);
    }
  };

  if (loading && !productsLoaded) {
    return <LoadingBlock page />;
  }

  const cartPanel = (
    <aside
      id="sales-cart-panel"
      className={`dg-cart card${compactLayout ? ' dg-cart-popover' : ''}`}
      role={compactLayout ? 'dialog' : undefined}
      aria-label="Shopping cart"
    >
      <div className="dg-cart-heading">
        <div>
          <h2><ShoppingCart size={19} aria-hidden="true" /> Cart</h2>
          <p>{cartItems.length} product{cartItems.length === 1 ? '' : 's'}</p>
        </div>
        {!sale && cart.length > 0 && (
          <button type="button" className="btn btn-sm btn-outline-secondary btn-ic" aria-label="Clear cart" title="Clear cart" onClick={() => { saleKey.current = newIdempotencyKey(); setCart([]); }}>
            <Trash2 size={14} aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {completed ? (
        <div className="dg-complete" role="status">
          <h3>Payment complete</h3>
          <p>Sale #{completed.sale.id} · {completed.payment.payment_method}</p>
          <p>Sold by: {completed.sale.employee_name || user?.name || '—'}</p>
          <div className="dg-total-row"><span>Grand total</span><strong>{formatPrice(completed.sale.grand_total, currency)}</strong></div>
          <div className="dg-total-row"><span>Cash received</span><strong>{formatPrice(completed.payment.tendered_amount, currency)}</strong></div>
          <div className="dg-total-row dg-change"><span>Change</span><strong>{formatPrice(completed.payment.change_amount, currency)}</strong></div>
          {!completed.invoice && (
            <p className="dg-invoice-error">{invoiceError || 'Invoice unavailable; find the sale in Sales history to retry.'}</p>
          )}
          <div className="dg-payment-actions mt-3">
            {completed.invoice && (
              <button type="button" className="btn btn-outline-primary btn-ic" onClick={() => setInvoiceId(completed.invoice.id)} title={completed.invoice.invoice_number}><Printer size={16} aria-hidden="true" /> Print invoice</button>
            )}
            <button type="button" className="btn btn-primary" onClick={startNewSale}>New sale</button>
          </div>
        </div>
      ) : cartItems.length === 0 ? (
        <EmptyState icon={ShoppingCart} title="Cart is empty">Choose available products to begin.</EmptyState>
      ) : (
        <>
          <h3 className="dg-cart-section-subtitle">Sale Items</h3>
          <div className="dg-cart-items">
            {cartItems.map((line) => (
              <div className="dg-cart-line" key={line.id}>
                <div className="dg-cart-line-info">
                  <strong>{line.name}</strong>
                  <span>{formatPrice(line.unitPrice, currency)} each</span>
                  {line.lineTotal !== null && <span className="dg-cart-line-total">{formatPrice(line.lineTotal, currency)}</span>}
                </div>
                {!sale ? (
                  <div className="dg-quantity-controls">
                    <button type="button" className="btn btn-sm btn-outline-secondary" aria-label={`Decrease ${line.name}`} onClick={() => updateQuantity(line.id, line.quantity - 1)}><Minus size={14} /></button>
                    <span aria-label={`${line.quantity} in cart`}>{line.quantity}</span>
                    <button type="button" className="btn btn-sm btn-outline-secondary" aria-label={`Increase ${line.name}`} onClick={() => updateQuantity(line.id, line.quantity + 1)} disabled={line.quantity >= (cart.find((c) => c.item.id === line.id)?.item.stock_quantity ?? Infinity)}><Plus size={14} /></button>
                    <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Remove ${line.name}`} onClick={() => updateQuantity(line.id, 0)}><Trash2 size={14} /></button>
                  </div>
                ) : <span className="dg-cart-quantity">× {line.quantity}</span>}
              </div>
            ))}
          </div>

          {(sale || preview || cartItems.length > 0) && (
            <div className="dg-server-totals" aria-label="Sale totals">
              <h3 className="dg-cart-section-subtitle">Sale Summary</h3>
              {(sale || preview) && (
                <div className="dg-total-row"><span>Subtotal</span><strong>{formatPrice(sale ? sale.subtotal : preview.subtotal, currency)}</strong></div>
              )}
              {!sale && (
                <div className="dg-summary-controls">
                  <FormField
                    as="select"
                    label="Discount"
                    name="discount-type"
                    value={discountType}
                    onChange={(event) => { saleKey.current = newIdempotencyKey(); setDiscountType(event.target.value); }}
                  >
                    <option value="none">No discount</option>
                    <option value="fixed">Fixed amount</option>
                    <option value="percent">Percentage</option>
                  </FormField>
                  {discountType !== 'none' && (
                    <FormField
                      label={discountType === 'percent' ? 'Discount (%)' : 'Discount Amount'}
                      name="discount-value"
                      type="number"
                      min="0"
                      step={discountType === 'percent' ? '0.0001' : '0.01'}
                      value={discountValue}
                      onChange={(event) => { saleKey.current = newIdempotencyKey(); setDiscountValue(event.target.value); }}
                    />
                  )}
                </div>
              )}
              {(sale || preview) && (
                <div className="dg-total-row"><span>Discount Amount</span><strong>{formatPrice(sale ? sale.discount_amount : preview.discount, currency)}</strong></div>
              )}
              {!sale && (
                <>
                  {taxRateError && <div className="dg-summary-alert"><Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={loadSalesConfig}>Retry</button>}>{taxRateError}</Alert></div>}
                  <FormField
                    label="Tax Rate (%)"
                    name="tax-rate"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={taxRateFocused ? taxRate : formatTaxRate(taxRate)}
                    onFocus={() => setTaxRateFocused(true)}
                    onBlur={() => setTaxRateFocused(false)}
                    onChange={(event) => {
                      saleKey.current = newIdempotencyKey();
                      setTaxRate(event.target.value.replace(/\D/g, ''));
                    }}
                    disabled={taxRateLoading || Boolean(taxRateError)}
                    required
                  />
                </>
              )}
              {sale && <div className="dg-total-row"><span>Tax Rate ({sale.tax_rate}%)</span></div>}
              {(sale || preview) && <div className="dg-total-row"><span>Tax Amount</span><strong>{formatPrice(sale ? sale.tax_amount : preview.tax, currency)}</strong></div>}
              {(sale || preview) && <div className="dg-total-row grand"><span>Grand total</span><strong>{formatPrice(amountDue, currency)}</strong></div>}
            </div>
          )}
          {!sale && !preview && <p className="form-text text-danger">Check the tax rate and discount to see the total.</p>}

          <div className="dg-cash-entry">
            <FormField
              label="Cash received"
              name="cash-received"
              type="text"
              inputMode="decimal"
              value={cashReceived}
              onChange={(event) => { paymentKey.current = newIdempotencyKey(); setCashReceived(event.target.value); }}
              disabled={busy}
              required
            />
            {amountDue && cashReceived !== '' && !isCashSufficient(cashReceived, amountDue) && (
              <div className="form-text text-danger">Enter at least {formatPrice(amountDue, currency)}.</div>
            )}
            {change !== null && <div className="dg-total-row dg-change"><span>Change</span><strong>{formatPrice(change, currency)}</strong></div>}
            {checkoutError && <Alert>{checkoutError}</Alert>}
            <div className="dg-cart-summary">
              <button
                type="button"
                className="btn btn-primary w-100"
                disabled={busy || !canInsert || taxRateLoading || Boolean(taxRateError) || !amountDue || !isCashSufficient(cashReceived, amountDue)}
                title={!canInsert ? 'Insert access is required' : undefined}
                onClick={() => { setCheckoutError(''); setConfirmPayment(true); }}
              >
                Payment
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
        aria-label={`Open cart with ${cartQuantity} item${cartQuantity === 1 ? '' : 's'}`}
        aria-haspopup="dialog"
        aria-expanded={cartOpen}
        aria-controls="sales-cart-panel"
        onClick={() => setCartOpen((current) => !current)}
      >
        <ShoppingCart size={19} aria-hidden="true" />
        {cartQuantity > 0 && <span className="dg-cart-count">{cartQuantity}</span>}
      </button>
      {cartOpen && cartPanel}
    </div>
  );

  return (
    <div className="dg-sales" style={canInsert && cartVisible ? undefined : { gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <div className="dg-sales-main">
        <PageHeader
          className="dg-sales-header"
          title="Sales"
          subtitle="Select products, then complete checkout with cash."
          actions={(
            <div className="d-flex align-items-center gap-2">
                <div className="dg-view-toggle btn-group" role="group" aria-label="Product layout">
                  <button type="button" className={`btn btn-ic fb-trigger ${view === 'grid' ? 'btn-primary' : 'btn-outline-secondary'}`} aria-pressed={view === 'grid'} aria-label="Grid view" title="Grid view" onClick={() => changeView('grid')}>
                    <LayoutGrid size={18} aria-hidden="true" />
                    <span className="d-none d-sm-inline">Grid</span>
                  </button>
                  <button type="button" className={`btn btn-ic fb-trigger ${view === 'list' ? 'btn-primary' : 'btn-outline-secondary'}`} aria-pressed={view === 'list'} aria-label="List view" title="List view" onClick={() => changeView('list')}>
                    <List size={18} aria-hidden="true" />
                    <span className="d-none d-sm-inline">List</span>
                  </button>
                </div>
                {canInsert && !compactLayout && (
                  <button
                    type="button"
                    className="btn btn-ic btn-outline-secondary fb-trigger"
                    aria-pressed={cartVisible}
                    aria-label={cartVisible ? 'Hide cart' : 'Show cart'}
                    title={cartVisible ? 'Hide cart' : 'Show cart'}
                    onClick={() => setCartVisible((visible) => !visible)}
                  >
                    {cartVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                )}
                {canViewHistory && (
                  <Link to={rolePath('/sales_history')} className="btn btn-ic btn-outline-secondary fb-trigger dg-history-btn" aria-label="Sales history" title="Sales history">
                    <History size={18} aria-hidden="true" />
                    <span className="d-none d-sm-inline">History</span>
                  </Link>
                )}
            </div>
          )}
        />
        <div className="dg-sales-sticky-filters">
          <FilterBar
            filters={[
              { key: 'search', label: 'Products', type: 'text', pinned: true, placeholder: 'Search products', disabled: Boolean(sale) },
              {
                key: 'categoryIds',
                label: 'Categories',
                icon: Tags,
                type: 'select',
                multiple: true,
                empty: [],
                disabled: Boolean(sale),
                options: [
                  { value: '', label: 'All categories' },
                  ...categories.map((category) => ({ value: String(category.id), label: category.name })),
                ],
              },
              { key: 'sort', label: 'Sort by', icon: ArrowUpDown, type: 'select', empty: DEFAULT_SORT, disabled: Boolean(sale), options: SORTS },
            ]}
            values={{ search, categoryIds, sort }}
            onChange={(key, value) => {
              if (key === 'search') {
                setSearch(value);
              } else if (key === 'categoryIds') {
                setCategoryIds(value);
              } else if (key === 'sort') {
                setSort(value);
              }
              setProductPage(1);
            }}
          >
            <button
              type="button"
              className={`btn btn-ic fb-trigger dg-unavailable-toggle ${onlyUnavailable ? 'btn-primary' : 'btn-outline-secondary'}`}
              aria-pressed={onlyUnavailable}
              aria-label={`Unavailable items: ${unavailableCount}`}
              title={onlyUnavailable ? 'Showing unavailable items only. Click to show all.' : 'Show unavailable items only'}
              onClick={() => { setOnlyUnavailable((value) => !value); setProductPage(1); }}
            >
              <Bell size={18} aria-hidden="true" />
              {unavailableCount > 0 && <span className="dg-unavailable-badge">{unavailableCount > 99 ? '99+' : unavailableCount}</span>}
            </button>
            {canInsert && compactLayout && !cartSlot && cartMenu}
          </FilterBar>
          {canInsert && compactLayout && cartSlot && createPortal(cartMenu, cartSlot)}
        </div>

        {catalogError && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={retryCatalog}>Retry</button>}>{catalogError}</Alert>}

        {productsLoaded && (loading || searchPending) && (
          <div className="dg-sales-loading" role="status">
            <span className="spinner-border spinner-border-sm" aria-hidden="true" />
            Updating products...
          </div>
        )}
        {!loading && !catalogError && products.length === 0 ? (
          <EmptyState icon={ShoppingCart} title="No products found">Try another search or category.</EmptyState>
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
                      <th className="col-price text-end">Price</th>
                      <th className="col-count text-end">Stock</th>
                      {canInsert && <th className="col-actions text-end">Add</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((item, index) => (
                      <tr key={item.id} className={isSellable(item) ? '' : 'dg-row-unavailable'}>
                        <td data-label="No">{(productPage - 1) * PAGE_SIZE + index + 1}</td>
                        <td data-label="">
                          <LogoImage src={item.image_url} className="thumb" fallback={<span className="thumb" aria-hidden="true"><ImageIcon size={20} /></span>} />
                        </td>
                        <td data-label="Name"><span className="fw-semibold">{item.name}</span></td>
                        <td data-label="Category">{item.category?.name || 'Uncategorized'}</td>
                        <td data-label="Price" className="text-end">{formatPrice(item.price, currency)}</td>
                        <td data-label="Stock" className="text-end">
                          <span className={`app-badge ${item.stock_quantity > 0 ? 'app-badge-success' : 'app-badge-muted'}`}>{item.stock_quantity}</span>
                        </td>
                        {canInsert && <td data-label="" className="text-end cell-actions">
                          {isSellable(item) ? (
                            <button type="button" className="dg-add-circle dg-add-inline" aria-label={`Add ${item.name} to cart`} onClick={() => addToCart(item)} disabled={Boolean(sale || completed)}>
                              <Plus size={18} aria-hidden="true" />
                            </button>
                          ) : <span className="badge text-bg-secondary">{item.is_available ? 'Out of stock' : 'Unavailable'}</span>}
                        </td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="dg-product-grid">
              {products.map((item) => (
                <article className={`dg-product-card card${isSellable(item) ? '' : ' unavailable'}`} key={item.id}>
                  <div className="dg-product-media">
                    <LogoImage src={item.image_url} className="dg-product-image" fallback={<div className="dg-product-image dg-product-placeholder" aria-hidden="true"><ImageIcon size={28} /></div>} />
                    {canInsert && isSellable(item) && (
                      <button type="button" className="dg-add-circle" aria-label={`Add ${item.name} to cart`} onClick={() => addToCart(item)} disabled={Boolean(sale || completed)}>
                        <Plus size={18} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <div className="dg-product-body">
                    <div className="dg-product-meta">{item.category?.name || 'Uncategorized'}</div>
                    <h2 className="dg-product-name">{item.name}</h2>
                    <div className="dg-product-footer">
                      <strong>{formatPrice(item.price, currency)}</strong>
                      {!item.is_available ? <span className="badge text-bg-secondary">Unavailable</span> : item.stock_quantity <= 0 ? <span className="badge text-bg-secondary">Out of stock</span> : <span className="text-secondary small">{item.stock_quantity} left</span>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : null}
        <Pagination meta={productMeta} onPage={setProductPage} />
      </div>

      {canInsert && cartVisible && !compactLayout && cartPanel}

      {confirmPayment && (
        <ConfirmModal
          title="Confirm cash payment"
          confirmLabel="Confirm payment"
          busy={busy}
          error={checkoutError}
          onConfirm={submitPayment}
          onCancel={() => setConfirmPayment(false)}
        >
          {sale
            ? `Record ${formatPrice(cashReceived, currency)} in cash for sale #${sale.id}?`
            : `Create this sale and record ${formatPrice(cashReceived, currency)} in cash?`}
        </ConfirmModal>
      )}
      {invoiceId && <InvoiceDialog invoiceId={invoiceId} autoPrint onClose={() => setInvoiceId(null)} />}
    </div>
  );
}
