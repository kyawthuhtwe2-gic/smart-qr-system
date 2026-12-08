import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, CreditCard, Eye } from 'lucide-react';
import { listInvoices } from '../../../api/sales';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import EmptyState from '../../../components/common/EmptyState';
import PageHeader from '../../../components/common/PageHeader';
import FilterBar from '../../../components/common/FilterBar';
import Pagination from '../../../components/common/Pagination';
import { LoadingBlock } from '../../../components/common/Spinner';
import useDebounce from '../../../hooks/useDebounce';
import { formatDate, paymentStatusLabel, statusClass } from './presentation';
import '../../../styles/history.css';

const PAGE_SIZE = Number.parseInt(import.meta.env.VITE_INVOICES_PAGE_SIZE, 10) || 6;

const SORTS = [
  { value: 'id:desc', label: 'Newest first' },
  { value: 'id:asc', label: 'Oldest first' },
  { value: 'issued_at:desc', label: 'Issue date new–old' },
  { value: 'issued_at:asc', label: 'Issue date old–new' },
  { value: 'invoice_number:asc', label: 'Invoice no. A–Z' },
  { value: 'invoice_number:desc', label: 'Invoice no. Z–A' },
];

const DEFAULT_SORT = 'id:desc';

export default function Invoices() {
  const [result, setResult] = useState({ data: [], meta: null });
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [sort, setSort] = useState(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const debouncedSearch = useDebounce(search);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sort_by, sort_dir] = sort.split(':');
      const response = await listInvoices({
        page,
        per_page: PAGE_SIZE,
        sort_by,
        sort_dir,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(paymentStatus ? { payment_status: paymentStatus } : {}),
      });
      setResult(response);
    } catch (requestError) {
      setError(parseApiError(requestError).message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, paymentStatus, sort]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  return (
    <div className="dg-page">
      <PageHeader title="Invoices" subtitle="Issued invoices with historical sale and shop details." />

      <FilterBar
        filters={[
          { key: 'search', label: 'Invoices', type: 'text', pinned: true, placeholder: 'Invoice number or customer' },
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
          { key: 'sort', label: 'Sort', icon: ArrowUpDown, type: 'select', empty: DEFAULT_SORT, options: SORTS },
        ]}
        values={{ search, paymentStatus, sort }}
        onChange={(key, value) => {
          if (key === 'search') setSearch(value);
          if (key === 'paymentStatus') setPaymentStatus(value);
          if (key === 'sort') setSort(value);
          setPage(1);
        }}
      />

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
