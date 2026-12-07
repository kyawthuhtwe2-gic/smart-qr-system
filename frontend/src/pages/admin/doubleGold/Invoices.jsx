import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Search } from 'lucide-react';
import { listInvoices } from '../../../api/sales';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import PageHeader from '../../../components/common/PageHeader';
import Pagination from '../../../components/common/Pagination';
import { LoadingBlock } from '../../../components/common/Spinner';
import useDebounce from '../../../hooks/useDebounce';
import { formatDate, paymentStatusLabel, statusClass } from './presentation';
import './history.css';

const PAGE_SIZE = 15;

export default function Invoices() {
  const [result, setResult] = useState({ data: [], meta: null });
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const debouncedSearch = useDebounce(search);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await listInvoices({
        page,
        per_page: PAGE_SIZE,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(paymentStatus ? { payment_status: paymentStatus } : {}),
      });
      setResult(response);
    } catch (requestError) {
      setError(parseApiError(requestError).message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, paymentStatus]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  return (
    <div className="dg-page">
      <PageHeader title="Invoices" subtitle="Issued invoices with historical sale and shop details." />

      <div className="dg-list-filters card">
        <label className="dg-list-search">
          <span className="visually-hidden">Search invoices</span>
          <Search size={18} aria-hidden="true" />
          <input type="search" className="form-control" placeholder="Invoice number or customer" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
        </label>
        <label className="visually-hidden" htmlFor="invoice-payment-filter">Filter by payment status</label>
        <select id="invoice-payment-filter" className="form-select" value={paymentStatus} onChange={(event) => { setPaymentStatus(event.target.value); setPage(1); }}>
          <option value="">All payment statuses</option>
          <option value="paid">Paid</option>
          <option value="partially_paid">Partially paid</option>
          <option value="unpaid">Unpaid</option>
        </select>
      </div>

      {error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={loadInvoices}>Retry</button>}>{error}</Alert>}

      <div className="card">
        {loading ? <LoadingBlock /> : result.data.length === 0 ? (
          <EmptyState title="No invoices found">Invoices are issued from completed sales.</EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table app-table responsive-table align-middle mb-0">
              <thead><tr><th>Invoice</th><th>Issue date</th><th>Customer</th><th>Payment</th><th className="text-end">Details</th></tr></thead>
              <tbody>
                {result.data.map((invoice) => (
                  <tr key={invoice.id}>
                    <td data-label="Invoice"><Link className="fw-semibold" to={`/admin/invoices/${invoice.id}`}>{invoice.invoice_number}</Link></td>
                    <td data-label="Issue date">{formatDate(invoice.issued_at)}</td>
                    <td data-label="Customer">{invoice.customer_name || 'Walk-in'}</td>
                    <td data-label="Payment"><span className={`badge ${statusClass(invoice.payment_status)}`}>{paymentStatusLabel(invoice.payment_status)}</span></td>
                    <td data-label="" className="text-end">
                      <Link className="btn btn-sm btn-outline-primary btn-ic" to={`/admin/invoices/${invoice.id}`} aria-label={`View invoice ${invoice.invoice_number}`}>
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
