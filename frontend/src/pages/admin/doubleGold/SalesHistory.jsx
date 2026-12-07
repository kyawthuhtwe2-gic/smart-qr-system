import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Search } from 'lucide-react';
import { listSales } from '../../../api/sales';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import PageHeader from '../../../components/common/PageHeader';
import Pagination from '../../../components/common/Pagination';
import { LoadingBlock } from '../../../components/common/Spinner';
import useCurrency from '../../../hooks/useCurrency';
import useDebounce from '../../../hooks/useDebounce';
import { formatPrice } from '../../../utils/format';
import { formatDateTime, paymentStatusLabel, statusClass } from './presentation';
import './history.css';

const PAGE_SIZE = 15;

export default function SalesHistory() {
  const currency = useCurrency();
  const [result, setResult] = useState({ data: [], meta: null });
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const debouncedSearch = useDebounce(search);

  const loadSales = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await listSales({
        page,
        per_page: PAGE_SIZE,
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
  }, [debouncedSearch, page, paymentStatus, status]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  return (
    <div className="dg-page">
      <PageHeader title="Sales history" subtitle="Review completed sales and their recorded payments." />

      <div className="dg-list-filters dg-sales-filters card">
        <label className="dg-list-search">
          <span className="visually-hidden">Search sales</span>
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            className="form-control"
            placeholder="Search customer or sale"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
          />
        </label>
        <label className="visually-hidden" htmlFor="sale-payment-filter">Filter by payment status</label>
        <select id="sale-payment-filter" className="form-select" value={paymentStatus} onChange={(event) => { setPaymentStatus(event.target.value); setPage(1); }}>
          <option value="">All payment statuses</option>
          <option value="paid">Paid</option>
          <option value="partially_paid">Partially paid</option>
          <option value="unpaid">Unpaid</option>
        </select>
        <label className="visually-hidden" htmlFor="sale-status-filter">Filter by sale status</label>
        <select id="sale-status-filter" className="form-select" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="">All sale statuses</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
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
                    <td data-label="Sale"><Link className="fw-semibold" to={`/admin/sales/${sale.id}`}>#{sale.id}</Link></td>
                    <td data-label="Date">{formatDateTime(sale.completed_at || sale.created_at)}</td>
                    <td data-label="Customer">{sale.customer_name || 'Walk-in'}</td>
                    <td data-label="Payment"><span className={`badge ${statusClass(sale.payment_status)}`}>{paymentStatusLabel(sale.payment_status)}</span></td>
                    <td data-label="Total" className="text-end">{formatPrice(sale.grand_total, currency)}</td>
                    <td data-label="" className="text-end">
                      <Link className="btn btn-sm btn-outline-primary btn-ic" to={`/admin/sales/${sale.id}`} aria-label={`View sale ${sale.id}`}>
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
      <p className="dg-list-note">Date-range filtering is not available in the current sales API.</p>
    </div>
  );
}
