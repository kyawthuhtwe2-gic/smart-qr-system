import { Link } from 'react-router-dom';
import useRolePath from '../../../hooks/useRolePath';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpDown, Eye, ShoppingCart, SlidersHorizontal, Truck } from 'lucide-react';
import { listAdjustments, listPurchases, listSuppliers } from '../../../api/warehouse';
import { parseApiError } from '../../../api/client';
import useCurrency from '../../../hooks/useCurrency';
import useDebounce from '../../../hooks/useDebounce';
import { formatPrice } from '../../../utils/format';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import FilterBar from '../../../components/common/FilterBar';
import IconButton from '../../../components/common/IconButton';
import PageHeader from '../../../components/common/PageHeader';
import Pagination from '../../../components/common/Pagination';
import { LoadingBlock } from '../../../components/common/Spinner';
import { WAREHOUSE_SUBTITLES } from './warehouseSubtitles';
import '../../../styles/history.css';

const DEFAULT_SORT = 'purchased_at:desc';
const SORTS = [
  { value: 'purchased_at:desc', label: 'Newest first' },
  { value: 'purchased_at:asc', label: 'Oldest first' },
  { value: 'total_cost:desc', label: 'Cost high–low' },
  { value: 'total_cost:asc', label: 'Cost low–high' },
];
const ADJUSTMENT_SORTS = [
  { value: 'adjusted_at:desc', label: 'Newest first' },
  { value: 'adjusted_at:asc', label: 'Oldest first' },
  { value: 'net_change:desc', label: 'Change high–low' },
  { value: 'net_change:asc', label: 'Change low–high' },
];
const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_WAREHOUSE_PAGE_SIZE, 10) || 10;

const signed = (n) => (Number(n) > 0 ? `+${n}` : String(n));
const changeClass = (n) => (Number(n) > 0 ? 'text-success fw-semibold' : 'text-danger fw-semibold');

export function AdjustmentDetails({ adjustment, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [onClose]);

  const items = adjustment.items || [];
  const addedUnits = items.reduce((sum, line) => sum + Math.max(0, Number(line.quantity_change)), 0);
  const removedUnits = items.reduce((sum, line) => sum + Math.min(0, Number(line.quantity_change)), 0);

  return (
    <>
      <div className='modal d-block' tabIndex='-1' role='dialog' aria-modal='true' aria-labelledby='adjustment-details-title' onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className='modal-dialog modal-dialog-centered modal-dialog-scrollable modal-xl'>
          <div className='modal-content'>
            <div className='modal-header'>
              <h2 className='modal-title h5' id='adjustment-details-title'>Adjustment #{adjustment.id}</h2>
              <button type='button' className='btn-close' aria-label='Close' onClick={onClose} />
            </div>
            <div className='modal-body'>
              <div className='dg-detail-grid'>
                <section className='card dg-panel'>
                  <h2>Items</h2>
                  <div className='table-responsive'>
                    <table className='table app-table align-middle mb-0'>
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th className='text-end'>Before</th>
                          <th className='text-end'>Change</th>
                          <th className='text-end'>After</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((line) => (
                          <tr key={line.id}>
                            <td>{line.item_name || '—'}</td>
                            <td className='text-end'>{line.quantity_before}</td>
                            <td className='text-end'><span className={changeClass(line.quantity_change)}>{signed(line.quantity_change)}</span></td>
                            <td className='text-end'>{line.quantity_after}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <aside className='card dg-panel'>
                  <h2>Adjustment summary</h2>
                  <div className='dg-total-row'><span>Adjustment date</span><strong>{adjustment.adjusted_at}</strong></div>
                  <div className='dg-total-row'><span>Items</span><strong>{items.length}</strong></div>
                  <div className='dg-total-row'><span>Stock added</span><strong>+{addedUnits}</strong></div>
                  <div className='dg-total-row grand'><span>Stock removed</span><strong>{signed(removedUnits)}</strong></div>
                  <h3 className='dg-section-title'>Reason</h3>
                  <div>{adjustment.reason || 'No reason given.'}</div>
                </aside>
              </div>
            </div>
            <div className='modal-footer'>
              <button type='button' className='btn btn-outline-secondary' onClick={onClose}>Close</button>
            </div>
          </div>
        </div>
      </div>
      <div className='modal-backdrop show' />
    </>
  );
}

export function PurchaseDetails({ purchase, currency, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [onClose]);

  const totalUnits = (purchase.items || []).reduce((sum, line) => sum + Number(line.quantity || 0), 0);

  return (
    <>
      <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="purchase-details-title" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-xl">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5" id="purchase-details-title">Purchase #{purchase.id}</h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body">
              <div className="dg-detail-grid">
                <section className="card dg-panel">
                  <h2>Items</h2>
                  <div className="table-responsive">
                    <table className="table app-table align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th className="text-end">Unit cost</th>
                          <th className="text-end">Qty</th>
                          <th className="text-end">Line total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(purchase.items || []).map((line) => (
                          <tr key={line.id}>
                            <td>{line.item_name || '—'}</td>
                            <td className="text-end">{formatPrice(line.unit_cost, currency)}</td>
                            <td className="text-end">{line.quantity}</td>
                            <td className="text-end">{formatPrice(line.line_total, currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <aside className="card dg-panel">
                  <h2>Purchase summary</h2>
                  <div className="dg-total-row"><span>Supplier</span><strong>{purchase.supplier_name || '—'}</strong></div>
                  <div className="dg-total-row"><span>Purchase date</span><strong>{purchase.purchased_at}</strong></div>
                  <div className="dg-total-row"><span>Reference</span><strong>{purchase.reference || '—'}</strong></div>
                  <div className="dg-total-row"><span>Total units</span><strong>{totalUnits}</strong></div>
                  <div className="dg-total-row grand"><span>Total cost</span><strong>{formatPrice(purchase.total_cost, currency)}</strong></div>
                  <h3 className="dg-section-title">Notes</h3>
                  <div>{purchase.notes || 'No additional notes.'}</div>
                </aside>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={onClose}>Close</button>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}

export default function WarehouseHistory() {
  const currency = useCurrency();
  const [activeTab, setActiveTab] = useState('purchases');
  const [purchaseFilters, setPurchaseFilters] = useState({ search: '', supplier_id: '', sort: DEFAULT_SORT });
  const [adjustmentFilters, setAdjustmentFilters] = useState({
    search: '',
    direction: '',
    sort: 'adjusted_at:desc',
  });
  const [purchasePage, setPurchasePage] = useState(1);
  const [adjustmentPage, setAdjustmentPage] = useState(1);
  const [suppliers, setSuppliers] = useState([]);
  const [purchaseResult, setPurchaseResult] = useState({ data: [], meta: null });
  const [adjustmentResult, setAdjustmentResult] = useState({ data: [], meta: null });
  const [purchaseLoading, setPurchaseLoading] = useState(true);
  const [adjustmentLoading, setAdjustmentLoading] = useState(true);
  const [purchaseError, setPurchaseError] = useState('');
  const [adjustmentError, setAdjustmentError] = useState('');
  const [viewing, setViewing] = useState(null);
  const [viewingAdjustment, setViewingAdjustment] = useState(null);
  const rolePath = useRolePath();
  const debouncedPurchaseSearch = useDebounce(purchaseFilters.search);
  const debouncedAdjustmentSearch = useDebounce(adjustmentFilters.search);
  const { supplier_id: supplierId, sort: purchaseSort } = purchaseFilters;
  const { direction, sort: adjustmentSort } = adjustmentFilters;

  useEffect(() => {
    listSuppliers({ per_page: 100, sort_by: 'name' })
      .then((r) => setSuppliers(r.data))
      .catch(() => {});
  }, []);

  const loadPurchases = useCallback(async () => {
    setPurchaseLoading(true);
    setPurchaseError('');
    try {
      const [sort_by, sort_dir] = purchaseSort.split(':');
      const params = { page: purchasePage, per_page: PAGE_SIZE, sort_by, sort_dir };
      if (debouncedPurchaseSearch.trim()) {
        params.search = debouncedPurchaseSearch.trim();
      }
      if (supplierId) {
        params.supplier_id = supplierId;
      }
      setPurchaseResult(await listPurchases(params));
    } catch (err) {
      setPurchaseError(parseApiError(err).message);
    } finally {
      setPurchaseLoading(false);
    }
  }, [purchasePage, debouncedPurchaseSearch, supplierId, purchaseSort]);

  const loadAdjustments = useCallback(async () => {
    setAdjustmentLoading(true);
    setAdjustmentError('');
    try {
      const [sort_by, sort_dir] = adjustmentSort.split(':');
      const params = { page: adjustmentPage, per_page: PAGE_SIZE, sort_by, sort_dir };
      if (debouncedAdjustmentSearch.trim()) {
        params.search = debouncedAdjustmentSearch.trim();
      }
      if (direction) {
        params.direction = direction;
      }
      setAdjustmentResult(await listAdjustments(params));
    } catch (err) {
      setAdjustmentError(parseApiError(err).message);
    } finally {
      setAdjustmentLoading(false);
    }
  }, [adjustmentPage, debouncedAdjustmentSearch, direction, adjustmentSort]);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases]);

  useEffect(() => {
    loadAdjustments();
  }, [loadAdjustments]);

  const closeDetails = useCallback(() => setViewing(null), []);
  const closeAdjustmentDetails = useCallback(() => setViewingAdjustment(null), []);
  const purchaseFiltered = Boolean(debouncedPurchaseSearch.trim() || supplierId);
  const adjustmentFiltered = Boolean(debouncedAdjustmentSearch.trim() || direction);

  return (
    <div className="dg-page">
      <Link to={rolePath('/warehouse')} className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to warehouse
      </Link>
      <PageHeader
        title="Warehouse history"
        subtitle={WAREHOUSE_SUBTITLES.purchase}
      />

      <ul className="nav settings-tabs settings-page-tabs mb-3" role="tablist" aria-label="Warehouse history">
        <li className="nav-item">
          <button
            type="button"
            role="tab"
            id="tab-purchases"
            aria-selected={activeTab === 'purchases'}
            aria-controls="panel-purchases"
            className={`nav-link btn-ic d-flex ${activeTab === 'purchases' ? 'active' : ''}`}
            onClick={() => setActiveTab('purchases')}
          >
            <ShoppingCart size={16} aria-hidden="true" />
            <span className="settings-tab-label">Purchases</span>
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            role="tab"
            id="tab-adjustments"
            aria-selected={activeTab === 'adjustments'}
            aria-controls="panel-adjustments"
            className={`nav-link btn-ic d-flex ${activeTab === 'adjustments' ? 'active' : ''}`}
            onClick={() => setActiveTab('adjustments')}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span className="settings-tab-label">Adjustments</span>
          </button>
        </li>
      </ul>

      <div id="panel-purchases" role="tabpanel" aria-labelledby="tab-purchases" hidden={activeTab !== 'purchases'}>
        <FilterBar
          filters={[
            { key: 'search', label: 'Search', type: 'text', pinned: true, placeholder: 'Search supplier or reference' },
            {
              key: 'supplier_id',
              label: 'Supplier',
              icon: Truck,
              type: 'select',
              options: [{ value: '', label: 'All suppliers' }, ...suppliers.map((s) => ({ value: String(s.id), label: s.name }))],
            },
            { key: 'sort', label: 'Sort by', icon: ArrowUpDown, type: 'select', empty: DEFAULT_SORT, options: SORTS },
          ]}
          values={purchaseFilters}
          onChange={(key, v) => {
            setPurchaseFilters((f) => ({ ...f, [key]: v }));
            setPurchasePage(1);
          }}
        />

        {purchaseError && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={loadPurchases}>Retry</button>}>{purchaseError}</Alert>}

        <div className="card">
          {purchaseLoading ? (
            <LoadingBlock />
          ) : purchaseResult.data.length === 0 ? (
            <EmptyState icon={ShoppingCart} title={purchaseFiltered ? 'No matching purchases' : 'No purchases yet'}>
              {purchaseFiltered ? 'Try changing or clearing the filters.' : 'Record a purchase from the Warehouse page and it will show here.'}
            </EmptyState>
          ) : (
            <div className="table-responsive">
              <table className="table app-table responsive-table align-middle mb-0">
                <thead>
                  <tr>
                    <th className="col-no">No</th>
                    <th>Date</th>
                    <th>Supplier</th>
                    <th>Reference</th>
                    <th className="col-count text-end">Items</th>
                    <th className="text-end">Total cost</th>
                    <th className="col-actions text-end">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {purchaseResult.data.map((purchase, index) => (
                    <tr key={purchase.id}>
                      <td data-label="No">{(purchasePage - 1) * PAGE_SIZE + index + 1}</td>
                      <td data-label="Date">{purchase.purchased_at}</td>
                      <td data-label="Supplier"><span className="fw-semibold">{purchase.supplier_name || '—'}</span></td>
                      <td data-label="Reference">{purchase.reference || '—'}</td>
                      <td data-label="Items" className="text-end">{purchase.items_count}</td>
                      <td data-label="Total cost" className="text-end">{formatPrice(purchase.total_cost, currency)}</td>
                      <td data-label="" className="text-end cell-actions">
                        <IconButton icon={Eye} label={`View purchase ${purchase.id}`} onClick={() => setViewing(purchase)} variant="outline-primary" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <Pagination meta={purchaseResult.meta} onPage={setPurchasePage} />
      </div>

      <div id="panel-adjustments" role="tabpanel" aria-labelledby="tab-adjustments" hidden={activeTab !== 'adjustments'}>
        <FilterBar
          filters={[
            { key: 'search', label: 'Search', type: 'text', pinned: true, placeholder: 'Search item or reason' },
            {
              key: 'direction',
              label: 'Direction',
              icon: SlidersHorizontal,
              type: 'select',
              options: [
                { value: '', label: 'All adjustments' },
                { value: 'increase', label: 'Increase' },
                { value: 'decrease', label: 'Decrease' },
              ],
            },
            { key: 'sort', label: 'Sort by', icon: ArrowUpDown, type: 'select', empty: 'adjusted_at:desc', options: ADJUSTMENT_SORTS },
          ]}
          values={adjustmentFilters}
          onChange={(key, v) => {
            setAdjustmentFilters((f) => ({ ...f, [key]: v }));
            setAdjustmentPage(1);
          }}
        />

        {adjustmentError && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={loadAdjustments}>Retry</button>}>{adjustmentError}</Alert>}

        <div className="card">
          {adjustmentLoading ? (
            <LoadingBlock />
          ) : adjustmentResult.data.length === 0 ? (
            <EmptyState icon={SlidersHorizontal} title={adjustmentFiltered ? 'No matching adjustments' : 'No adjustments yet'}>
              {adjustmentFiltered ? 'Try changing or clearing the filters.' : 'Stock adjustments from the Warehouse page will show here.'}
            </EmptyState>
          ) : (
            <div className="table-responsive">
              <table className="table app-table responsive-table align-middle mb-0">
                <thead>
                  <tr>
                    <th className="col-no">No</th>
                    <th>Date</th>
                    <th>Reason</th>
                    <th className="text-end">Items</th>
                    <th className="text-end">Net change</th>
                    <th className="col-actions text-end">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {adjustmentResult.data.map((adjustment, index) => (
                    <tr key={adjustment.id}>
                      <td data-label="No">{(adjustmentPage - 1) * PAGE_SIZE + index + 1}</td>
                      <td data-label="Date">{adjustment.adjusted_at}</td>
                      <td data-label="Reason"><span className="fw-semibold">{adjustment.reason || '—'}</span></td>
                      <td data-label="Items" className="text-end">{adjustment.items_count}</td>
                      <td data-label="Net change" className="text-end">
                        <span className={changeClass(adjustment.net_change)}>{signed(adjustment.net_change)}</span>
                      </td>
                      <td data-label="" className="text-end cell-actions">
                        <IconButton icon={Eye} label={`View adjustment ${adjustment.id}`} onClick={() => setViewingAdjustment(adjustment)} variant="outline-primary" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <Pagination meta={adjustmentResult.meta} onPage={setAdjustmentPage} />
      </div>

      {viewingAdjustment && <AdjustmentDetails adjustment={viewingAdjustment} onClose={closeAdjustmentDetails} />}
      {viewing && <PurchaseDetails purchase={viewing} currency={currency} onClose={closeDetails} />}
    </div>
  );
}
