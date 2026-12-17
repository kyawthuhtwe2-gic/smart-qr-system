import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { getInvoice } from '../../../api/sales';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import { LoadingBlock } from '../../../components/common/Spinner';
import { formatPrice } from '../../../utils/format';
import { formatDate, formatDateTime, paymentStatusLabel, statusClass } from './presentation';
import '../../../styles/invoice.css';

/**
 * Invoice preview dialog, or a print-only document when `autoPrint` is enabled.
 */
export default function InvoiceDialog({ invoiceId, onClose, autoPrint = false }) {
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

  const loaded = Boolean(invoice?.sale);
  useEffect(() => {
    if (!autoPrint || !loaded) {
      return undefined;
    }
    const closeAfterPrint = () => onClose();
    window.addEventListener('afterprint', closeAfterPrint);
    const timer = setTimeout(() => window.print(), 300);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('afterprint', closeAfterPrint);
    };
  }, [autoPrint, loaded, onClose]);

  useEffect(() => {
    if (autoPrint) {
      document.body.classList.add('dg-invoice-print-open');
      return () => document.body.classList.remove('dg-invoice-print-open');
    }

    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [autoPrint, onClose]);

  const sale = invoice?.sale;
  const currency = invoice?.currency || '';
  const invoiceDocument = !loading && !error && sale && (
    <article className="dg-invoice-document" aria-label="Invoice">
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
  );

  if (autoPrint) {
    return createPortal(
      <>
        {loading && <span className="visually-hidden" role="status">Preparing invoice for printing.</span>}
        {error && <div className="dg-invoice-print-error"><Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={loadInvoice}>Retry</button>}>{error}</Alert></div>}
        {!loading && !error && !sale && <div className="dg-invoice-print-error"><Alert>Invoice sale details are unavailable.</Alert></div>}
        {invoiceDocument && <div className="dg-invoice-print-only">{invoiceDocument}</div>}
      </>,
      document.body,
    );
  }

  return createPortal(
    <div className="dg-invoice-dialog">
      <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-labelledby="invoice-dialog-title" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable modal-lg">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title h5" id="invoice-dialog-title">
                {invoice ? invoice.invoice_number : 'Invoice'}
                {invoice && <small className="text-secondary fw-normal ms-2">Issued {formatDate(invoice.issued_at)}</small>}
              </h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body">
              {loading && <LoadingBlock />}
              {!loading && error && <Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={loadInvoice}>Retry</button>}>{error}</Alert>}
              {!loading && !error && !sale && <Alert>Invoice sale details are unavailable.</Alert>}
              {invoiceDocument}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={onClose}>Close</button>
              <button type="button" className="btn btn-primary btn-ic" disabled={!sale} onClick={() => window.print()}>
                <Printer size={16} aria-hidden="true" /> Print
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </div>,
    document.body,
  );
}
