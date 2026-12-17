import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import useRolePath from '../../../hooks/useRolePath';
import useNewParam from '../../../hooks/useNewParam';
import { useCallback, useEffect, useState } from 'react';
import { ArrowUpDown, Eye, Plus, ShoppingCart, Truck } from 'lucide-react';
import { listPurchases, listSuppliers } from '../../../api/warehouse';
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
import WarehouseTabs, { WAREHOUSE_SUBTITLES } from './WarehouseTabs';
import '../../../styles/history.css';

const DEFAULT_SORT = 'purchased_at:desc';
const SORTS = [
  { value: 'purchased_at:desc', label: 'Newest first' },
  { value: 'purchased_at:asc', label: 'Oldest first' },
  { value: 'total_cost:desc', label: 'Cost high–low' },
  { value: 'total_cost:asc', label: 'Cost low–high' },
];
const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_WAREHOUSE_PAGE_SIZE, 10) || 10;

function PurchaseDetails({ purchase, currency, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [onClose]);

  return (
    <>
      <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="purchase-details-title" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-lg">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5" id="purchase-details-title">Purchase #{purchase.id}</h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body">
              <div className="row g-3 mb-3">
                <div className="col-6 col-md-3"><div className="small text-secondary">Supplier</div><strong>{purchase.supplier_name || '—'}</strong></div>
                <div className="col-6 col-md-3"><div className="small text-secondary">Date</div><strong>{purchase.purchased_at}</strong></div>
                <div className="col-6 col-md-3"><div className="small text-secondary">Reference</div><strong>{purchase.reference || '—'}</strong></div>
                <div className="col-6 col-md-3"><div className="small text-secondary">Total cost</div><strong>{formatPrice(purchase.total_cost, currency)}</strong></div>
              </div>
              <div className="table-responsive">
                <table className="table app-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th className="text-end">Qty</th>
                      <th className="text-end">Unit cost</th>
                      <th className="text-end">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(purchase.items || []).map((line) => (
                      <tr key={line.id}>
                        <td>{line.item_name || '—'}</td>
                        <td className="text-end">{line.quantity}</td>
                        <td className="text-end">{formatPrice(line.unit_cost, currency)}</td>
                        <td className="text-end">{formatPrice(line.line_total, currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {purchase.notes && <p className="small text-secondary mt-3 mb-0">Notes: {purchase.notes}</p>}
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

export default function PurchaseHistory() {
  const canInsert = useOutletContext()?.can(['warehouse_insert']);
  const currency = useCurrency();
  const [filters, setFilters] = useState({ search: '', supplier_id: '', sort: DEFAULT_SORT });
  const [page, setPage] = useState(1);
  const [suppliers, setSuppliers] = useState([]);
  const [result, setResult] = useState({ data: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(null);
  const rolePath = useRolePath();
  const navigate = useNavigate();
  // `?new=1` (dashboard quick action) goes straight to the new-purchase page.
  const openNew = useNewParam(canInsert);
  useEffect(() => {
    if (openNew) navigate(rolePath('/warehouse/purchases/new'), { replace: true });
  }, [openNew, navigate, rolePath]);
  const debouncedSearch = useDebounce(filters.search);
  const { supplier_id: supplierId, sort } = filters;

  useEffect(() => {
    listSuppliers({ per_page: 100, sort_by: 'name' })
      .then((r) => setSuppliers(r.data))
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
      if (supplierId) {
        params.supplier_id = supplierId;
      }
      setResult(await listPurchases(params));
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, supplierId, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const closeDetails = useCallback(() => setViewing(null), []);
  const filtered = Boolean(debouncedSearch.trim() || supplierId);

  return (
    <div className="dg-page">
      <PageHeader
        title="Warehouse"
        subtitle={WAREHOUSE_SUBTITLES.purchase}
        actions={
          canInsert && (
          <Link to={rolePath('/warehouse/purchases/new')} className="btn btn-primary btn-ic" aria-label="Add purchase" title="Add purchase">
            <Plus size={17} aria-hidden="true" />
            <span className="d-none d-sm-inline">Add purchase</span>
          </Link>
          )
        }
      />
      <WarehouseTabs />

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
          <EmptyState icon={ShoppingCart} title={filtered ? 'No matching purchases' : 'No purchases yet'}>
            {filtered ? 'Try changing or clearing the filters.' : 'Record a purchase from the Warehouse page and it will show here.'}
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
                {result.data.map((purchase, index) => (
                  <tr key={purchase.id}>
                    <td data-label="No">{(page - 1) * PAGE_SIZE + index + 1}</td>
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

      <Pagination meta={result.meta} onPage={setPage} />

      {viewing && <PurchaseDetails purchase={viewing} currency={currency} onClose={closeDetails} />}
    </div>
  );
}
