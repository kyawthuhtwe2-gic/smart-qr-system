import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpDown, Eye } from 'lucide-react';
import IconButton from '../../../components/common/IconButton';
import { listSales } from '../../../api/sales';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import PageHeader from '../../../components/common/PageHeader';
import FilterBar from '../../../components/common/FilterBar';
import Pagination from '../../../components/common/Pagination';
import { LoadingBlock } from '../../../components/common/Spinner';
import useCurrency from '../../../hooks/useCurrency';
import useDebounce from '../../../hooks/useDebounce';
import { formatPrice } from '../../../utils/format';
import InvoiceDialog from './InvoiceDialog';
import { formatDateTime, paymentStatusLabel, statusClass } from './presentation';
import '../../../styles/history.css';
import useRolePath from '../../../hooks/useRolePath';

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_SALES_HISTORY_PAGE_SIZE, 10) || 6;

const SORTS = [
  { value: 'id:desc', label: 'Newest first' },
  { value: 'id:asc', label: 'Oldest first' },
  { value: 'grand_total:desc', label: 'Total high–low' },
  { value: 'grand_total:asc', label: 'Total low–high' },
];

const DEFAULT_SORT = 'id:desc';

export default function SalesHistory() {
  const rolePath = useRolePath();
  const currency = useCurrency();
  const [result, setResult] = useState({ data: [], meta: null });
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [invoiceId, setInvoiceId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const debouncedSearch = useDebounce(search);

  const loadSales = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sort_by, sort_dir] = sort.split(':');
      const response = await listSales({
        page,
        per_page: PAGE_SIZE,
        sort_by,
        sort_dir,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        payment_status: 'paid',
      });
      setResult(response);
    } catch (requestError) {
      setError(parseApiError(requestError).message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, sort]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  return (
    <div className="dg-page">
      <Link to={rolePath('/sales')} className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to sales
      </Link>
      <PageHeader title="Sales history" subtitle="Paid sales, their payments and invoices." />

      <div className="dg-sales-history-filters">
        <FilterBar
          filters={[
            { key: 'search', label: 'Sales', type: 'text', pinned: true, placeholder: 'Search sale no., customer, employee or invoice no.' },
            { key: 'sort', label: 'Sort by', icon: ArrowUpDown, type: 'select', empty: DEFAULT_SORT, options: SORTS },
          ]}
          values={{ search, sort }}
          onChange={(key, value) => {
            if (key === 'search') setSearch(value);
            if (key === 'sort') setSort(value);
            setPage(1);
          }}
        />
      </div>

      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={loadSales}>Retry</button>}>{error}</Alert>}

      <div className="card">
        {loading ? <LoadingBlock /> : result.data.length === 0 ? (
          <EmptyState title="No sales found">Try changing the search or filters.</EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table app-table responsive-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Sale</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Employee</th>
                  <th>Payment</th>
                  <th>Invoice</th>
                  <th className="text-end">Total</th>
                  <th className="text-end">Details</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((sale) => (
                  <tr key={sale.id}>
                    <td data-label="Sale"><Link className="fw-semibold" to={rolePath(`/sales_history/${sale.id}`)}>#{sale.id}</Link></td>
                    <td data-label="Date">{formatDateTime(sale.completed_at || sale.created_at)}</td>
                    <td data-label="Customer">{sale.customer_name || 'Walk-in'}</td>
                    <td data-label="Employee">{sale.employee_name || '—'}</td>
                    <td data-label="Payment"><span className={`badge ${statusClass(sale.payment_status)}`}>{paymentStatusLabel(sale.payment_status)}</span></td>
                    <td data-label="Invoice">
                      {sale.invoice ? <button type="button" className="btn btn-link p-0" onClick={() => setInvoiceId(sale.invoice.id)}>{sale.invoice.invoice_number}</button> : <span className="text-secondary">—</span>}
                    </td>
                    <td data-label="Total" className="text-end">{formatPrice(sale.grand_total, currency)}</td>
                    <td data-label="" className="text-end">
                      <IconButton icon={Eye} label={`View sale ${sale.id}`} to={rolePath(`/sales_history/${sale.id}`)} variant="outline-primary" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Pagination meta={result.meta} onPage={setPage} />
      {invoiceId && <InvoiceDialog invoiceId={invoiceId} onClose={() => setInvoiceId(null)} />}
    </div>
  );
}
