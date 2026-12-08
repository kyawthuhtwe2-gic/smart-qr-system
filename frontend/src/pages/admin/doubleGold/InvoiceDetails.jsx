import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { getInvoice } from '../../../api/sales';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import PageHeader from '../../../components/common/PageHeader';
import { LoadingBlock } from '../../../components/common/Spinner';
import { formatPrice } from '../../../utils/format';
import { formatDate, formatDateTime, paymentStatusLabel, statusClass } from './presentation';
import '../../../styles/invoice.css';

export default function InvoiceDetails() {
  const { invoiceId } = useParams();
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadInvoice = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setInvoice(await getInvoice(invoiceId));
    } catch (requestError) {
      setError(parseApiError(requestError).message);
    } finally {
      setLoading(false);
    }
  }, [invoiceId]);

  useEffect(() => {
    loadInvoice();
  }, [loadInvoice]);

  if (loading) return <LoadingBlock page />;
  if (error) return <><Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={loadInvoice}>Retry</button>}>{error}</Alert><Link className="btn btn-outline-secondary" to="/admin/sales_history"><ArrowLeft size={16} /> Sales history</Link></>;
  if (!invoice?.sale) return <Alert>Invoice sale details are unavailable.</Alert>;

  const { sale } = invoice;
  const currency = invoice.currency || 'USD';

  return (
    <div className="dg-page">
      <div className="dg-print-actions">
        <Link className="dg-back-link" to="/admin/sales_history"><ArrowLeft size={16} aria-hidden="true" /> Sales history</Link>
        <button type="button" className="btn btn-primary btn-ic" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print invoice</button>
      </div>
      <PageHeader title={invoice.invoice_number} subtitle={`Issued ${formatDate(invoice.issued_at)}`} />

      <article className="dg-invoice-document card" aria-label="Invoice">
        <header className="dg-invoice-header">
          <div>
            <h2>{invoice.shop_name || 'Shop'}</h2>
            {invoice.shop_address && <p>{invoice.shop_address}</p>}
            {invoice.shop_phone && <p>{invoice.shop_phone}</p>}
          </div>
          <div className="dg-invoice-title">
            <span>INVOICE</span>
            <strong>{invoice.invoice_number}</strong>
            <span>{formatDate(invoice.issued_at)}</span>
          </div>
        </header>

        <section className="dg-invoice-parties">
          <div>
            <span className="dg-invoice-label">Bill to</span>
            <strong>{invoice.customer_name || 'Walk-in customer'}</strong>
            {invoice.customer_phone && <span>{invoice.customer_phone}</span>}
            {invoice.customer_email && <span>{invoice.customer_email}</span>}
          </div>
          <div>
            <span className="dg-invoice-label">Payment status</span>
            <span className={`badge ${statusClass(invoice.payment_status)}`}>{paymentStatusLabel(invoice.payment_status)}</span>
            <span>Sale #{sale.id}</span>
            <span>{formatDateTime(sale.completed_at || sale.created_at)}</span>
          </div>
        </section>

        <div className="table-responsive">
          <table className="table align-middle dg-invoice-table">
            <thead><tr><th>Product</th><th className="text-end">Qty</th><th className="text-end">Unit price</th><th className="text-end">Amount</th></tr></thead>
            <tbody>
              {sale.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.product_name}<small className="d-block text-secondary">{item.category_name || ''}</small></td>
                  <td className="text-end">{item.quantity}</td>
                  <td className="text-end">{formatPrice(item.unit_price, currency)}</td>
                  <td className="text-end">{formatPrice(item.line_total, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="dg-invoice-bottom">
          <div className="dg-invoice-payments">
            <span className="dg-invoice-label">Payments</span>
            {sale.payments?.length ? sale.payments.map((payment) => (
              <div className="dg-invoice-payment" key={payment.id}>
                <span>{payment.payment_method} · {formatDate(payment.paid_at)}</span>
                <strong>{formatPrice(payment.amount_applied, currency)}</strong>
              </div>
            )) : <span>No payment recorded</span>}
          </div>
          <div className="dg-invoice-totals">
            <div className="dg-total-row"><span>Subtotal</span><strong>{formatPrice(sale.subtotal, currency)}</strong></div>
            <div className="dg-total-row"><span>Discount</span><strong>{formatPrice(sale.discount_amount, currency)}</strong></div>
            <div className="dg-total-row"><span>Tax ({sale.tax_rate}%)</span><strong>{formatPrice(sale.tax_amount, currency)}</strong></div>
            <div className="dg-total-row grand"><span>Total</span><strong>{formatPrice(sale.grand_total, currency)}</strong></div>
          </div>
        </div>
        <footer className="dg-invoice-footer">Thank you for your business.</footer>
      </article>
    </div>
  );
}
