import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, CircleCheck, CreditCard, Eye } from 'lucide-react';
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
import { formatDateTime, paymentStatusLabel, statusClass } from './presentation';
import '../../../styles/history.css';

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_SALES_HISTORY_PAGE_SIZE, 10) || 6;

const SORTS = [
  { value: 'id:desc', label: 'Newest first' },
  { value: 'id:asc', label: 'Oldest first' },
  { value: 'grand_total:desc', label: 'Total high–low' },
  { value: 'grand_total:asc', label: 'Total low–high' },
];

const DEFAULT_SORT = 'id:desc';

export default function SalesHistory() {
  const currency = useCurrency();
  const [result, setResult] = useState({ data: [], meta: null });
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [page, setPage] = useState(1);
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
        ...(paymentStatus ? { payment_status: paymentStatus } : {}),
        ...(status ? { status } : {}),
      });
      setResult(response);
    } catch (requestError) {
      setError(parseApiError(requestError).message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, paymentStatus, status, sort]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  return (
    <div className="dg-page">
      <PageHeader title="Sales history" subtitle="Review completed sales and their recorded payments." />

      <div className="dg-sales-history-filters">
        <FilterBar
          filters={[
            { key: 'search', label: 'Sales', type: 'text', pinned: true, placeholder: 'Search customer or sale' },
            {
              key: 'paymentStatus',
              label: 'Payment',
              icon: CreditCard,
              type: 'select',
              options: [
                { value: '', label: 'All payment statuses' },
                { value: 'paid', label: 'Paid' },
                { value: 'partially_paid', label: 'Partially paid' },
                { value: 'unpaid', label: 'Unpaid' },
              ],
            },
            {
              key: 'status',
              label: 'Sale status',
              icon: CircleCheck,
              type: 'select',
              options: [
                { value: '', label: 'All sale statuses' },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' },
              ],
            },
            { key: 'sort', label: 'Sort', icon: ArrowUpDown, type: 'select', empty: DEFAULT_SORT, options: SORTS },
          ]}
          values={{ search, paymentStatus, status, sort }}
          onChange={(key, value) => {
            if (key === 'search') setSearch(value);
            if (key === 'paymentStatus') setPaymentStatus(value);
            if (key === 'status') setStatus(value);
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
                  <th>Payment</th>
                  <th className="text-end">Total</th>
                  <th className="text-end">Details</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((sale) => (
                  <tr key={sale.id}>
                    <td data-label="Sale"><Link className="fw-semibold" to={`/admin/sales_history/${sale.id}`}>#{sale.id}</Link></td>
                    <td data-label="Date">{formatDateTime(sale.completed_at || sale.created_at)}</td>
                    <td data-label="Customer">{sale.customer_name || 'Walk-in'}</td>
                    <td data-label="Payment"><span className={`badge ${statusClass(sale.payment_status)}`}>{paymentStatusLabel(sale.payment_status)}</span></td>
                    <td data-label="Total" className="text-end">{formatPrice(sale.grand_total, currency)}</td>
                    <td data-label="" className="text-end">
                      <Link className="btn btn-sm btn-outline-primary btn-ic" to={`/admin/sales_history/${sale.id}`} aria-label={`View sale ${sale.id}`}>
                        <Eye size={16} aria-hidden="true" /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <Pagination meta={result.meta} onPage={setPage} />
    </div>
  );
}
