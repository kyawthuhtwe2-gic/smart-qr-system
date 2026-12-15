import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useOutletContext } from 'react-router-dom';
import { ArrowLeft, Plus, ReceiptText } from 'lucide-react';
import { createRefund, getSale, issueInvoice, recordPayment } from '../../../api/sales';
import { parseApiError } from '../../../api/client';
import Alert from '../../../components/common/Alert';
import ConfirmModal from '../../../components/common/ConfirmModal';
import PageHeader from '../../../components/common/PageHeader';
import { LoadingBlock } from '../../../components/common/Spinner';
import FormField from '../../../components/forms/FormField';
import { useToast } from '../../../context/ToastContext';
import useCurrency from '../../../hooks/useCurrency';
import { formatPrice } from '../../../utils/format';
import { newIdempotencyKey } from './cash';
import InvoiceDialog from './InvoiceDialog';
import { formatDateTime, paymentStatusLabel, statusClass } from './presentation';
import '../../../styles/history.css';
import useRolePath from '../../../hooks/useRolePath';

const toCents = (value) => {
  const match = /^\s*(\d{1,10})(?:\.(\d{1,2}))?\s*$/.exec(String(value ?? ''));
  return match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : null;
};

export default function SaleDetails() {
  const { saleId } = useParams();
  const rolePath = useRolePath();
  const currency = useCurrency();
  const toast = useToast();
  const { can } = useOutletContext();
  const canInsert = can(['sales_history_insert']);
  const canRefund = can(['refunds_insert']);
  const [sale, setSale] = useState(null);
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundPaymentId, setRefundPaymentId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundKey, setRefundKey] = useState(newIdempotencyKey);
  const [refundBusy, setRefundBusy] = useState(false);
  const [refundError, setRefundError] = useState('');
  const [refundFieldErrors, setRefundFieldErrors] = useState({});
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [payMethod, setPayMethod] = useState('cash');
  const [payAmount, setPayAmount] = useState('');
  const [payKey, setPayKey] = useState(newIdempotencyKey);
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState('');

  const loadSale = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getSale(saleId);
      setSale(data);
      setInvoice(data.invoice || null);
    } catch (requestError) {
      setError(parseApiError(requestError).message);
    } finally {
      setLoading(false);
    }
  }, [saleId]);

  useEffect(() => {
    loadSale();
  }, [loadSale]);

  const openRefund = () => {
    setRefundPaymentId(sale?.payments?.[0] ? String(sale.payments[0].id) : '');
    setRefundAmount('');
    setRefundReason('');
    setRefundKey(newIdempotencyKey());
    setRefundError('');
    setRefundFieldErrors({});
    setRefundOpen(true);
  };

  const submitRefund = async () => {
    setRefundError('');
    if (!sale || !refundPaymentId) {
      setRefundError('Choose an original payment to refund.');
      return;
    }
    const amountCents = toCents(refundAmount);
    const selectedPayment = sale.payments.find((payment) => String(payment.id) === refundPaymentId);
    const fieldErrors = {};
    if (String(refundAmount).trim() === '') {
      fieldErrors.amount = ['Enter the refund amount.'];
    } else if (amountCents === null) {
      fieldErrors.amount = ['Use a valid amount with up to 2 decimal places.'];
    } else if (amountCents <= 0) {
      fieldErrors.amount = ['The refund amount must be greater than zero.'];
    } else if (selectedPayment && amountCents > (toCents(selectedPayment.amount_applied) ?? 0)) {
      fieldErrors.amount = [`The refund cannot exceed this payment (${formatPrice(selectedPayment.amount_applied, currency)}).`];
    }
    if (!refundReason.trim()) {
      fieldErrors.reason = ['Enter the reason for the refund.'];
    }
    setRefundFieldErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) {
      return;
    }
    setRefundBusy(true);
    try {
      await createRefund(sale.id, {
        idempotency_key: refundKey,
        payment_id: Number(refundPaymentId),
        amount: refundAmount,
        reason: refundReason,
      });
      toast.success('Refund recorded.');
      setRefundOpen(false);
      setRefundKey(newIdempotencyKey());
      await loadSale();
    } catch (requestError) {
      const { message, errors } = parseApiError(requestError);
      setRefundFieldErrors(errors);
      setRefundError(Object.keys(errors).length > 0 ? '' : message);
    } finally {
      setRefundBusy(false);
    }
  };

  const paidCents = (sale?.payments || []).reduce((total, payment) => total + (toCents(payment.amount_applied) ?? 0), 0);
  const outstandingCents = sale ? Math.max(0, (toCents(sale.grand_total) ?? 0) - paidCents) : 0;
  const outstanding = (outstandingCents / 100).toFixed(2);
  const canAddPayment = Boolean(sale) && sale.status === 'completed' && outstandingCents > 0;

  const openPayment = () => {
    setPayMethod('cash');
    setPayAmount(outstanding);
    setPayKey(newIdempotencyKey());
    setPayError('');
    setPayOpen(true);
  };

  const submitPayment = async () => {
    const cents = toCents(payAmount);
    if (cents === null || cents <= 0) {
      setPayError('Enter an amount greater than zero.');
      return;
    }
    if (payMethod !== 'cash' && cents > outstandingCents) {
      setPayError('The payment cannot exceed the outstanding balance.');
      return;
    }
    setPayBusy(true);
    setPayError('');
    try {
      await recordPayment(sale.id, {
        idempotency_key: payKey,
        payment_method: payMethod,
        ...(payMethod === 'cash' ? { tendered_amount: payAmount } : { amount: payAmount }),
      });
      toast.success('Payment recorded.');
      setPayOpen(false);
      setPayKey(newIdempotencyKey());
      await loadSale();
    } catch (requestError) {
      setPayError(parseApiError(requestError).message);
    } finally {
      setPayBusy(false);
    }
  };

  const createInvoice = async () => {
    if (!sale) return;
    setInvoiceBusy(true);
    try {
      const result = await issueInvoice(sale.id);
      setInvoice(result);
      toast.success('Invoice is ready.');
    } catch (requestError) {
      setError(parseApiError(requestError).message);
    } finally {
      setInvoiceBusy(false);
    }
  };

  if (loading) return <LoadingBlock page />;

  if (error && !sale) {
    return <><Alert action={<button type="button" className="btn btn-sm btn-outline-danger" onClick={loadSale}>Retry</button>}>{error}</Alert><Link className="btn btn-outline-secondary" to={rolePath('/sales_history')}><ArrowLeft size={16} /> Sales history</Link></>;
  }

  if (!sale) return null;

  return (
    <div className="dg-page">
      <Link className="dg-back-link" to={rolePath('/sales_history')}><ArrowLeft size={16} aria-hidden="true" /> Sales history</Link>
      <PageHeader
        title={`Sale #${sale.id}`}
        subtitle={`Completed ${formatDateTime(sale.completed_at || sale.created_at)}`}
        actions={
          <>
            {invoice ? (
              <button type="button" className="btn btn-primary btn-ic" aria-label="Invoice" title="Invoice" onClick={() => setInvoiceOpen(true)}><ReceiptText size={16} aria-hidden="true" /> <span className="d-none d-sm-inline">Invoice</span></button>
            ) : canInsert && (
              <button type="button" className="btn btn-primary btn-ic" aria-label="Issue invoice" title="Issue invoice" disabled={invoiceBusy} onClick={createInvoice}><ReceiptText size={16} aria-hidden="true" /> <span className="d-none d-sm-inline">{invoiceBusy ? 'Issuing...' : 'Issue invoice'}</span></button>
            )}
          </>
        }
      />
      {error && <Alert>{error}</Alert>}

      <div className="dg-detail-grid">
        <section className="card dg-panel">
          <h2>Items</h2>
          <div className="table-responsive">
            <table className="table app-table align-middle mb-0">
              <thead><tr><th>Product</th><th className="text-end">Unit price</th><th className="text-end">Qty</th><th className="text-end">Line total</th></tr></thead>
              <tbody>
                {sale.items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.product_name}<small className="d-block text-secondary">{item.category_name || 'Uncategorized'}</small></td>
                    <td className="text-end">{formatPrice(item.unit_price, currency)}</td>
                    <td className="text-end">{item.quantity}</td>
                    <td className="text-end">{formatPrice(item.line_total, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="card dg-panel">
          <h2>Sale summary</h2>
          <div className="dg-total-row"><span>Status</span><strong>{sale.status}</strong></div>
          <div className="dg-total-row"><span>Payment status</span><span className={`badge ${statusClass(sale.payment_status)}`}>{paymentStatusLabel(sale.payment_status)}</span></div>
          <div className="dg-total-row"><span>Subtotal</span><strong>{formatPrice(sale.subtotal, currency)}</strong></div>
          <div className="dg-total-row"><span>Discount</span><strong>{formatPrice(sale.discount_amount, currency)}</strong></div>
          <div className="dg-total-row"><span>Tax ({sale.tax_rate}%)</span><strong>{formatPrice(sale.tax_amount, currency)}</strong></div>
          <div className="dg-total-row grand"><span>Grand total</span><strong>{formatPrice(sale.grand_total, currency)}</strong></div>
          {outstandingCents > 0 && sale.status === 'completed' && (
            <div className="dg-total-row"><span>Outstanding</span><strong>{formatPrice(outstanding, currency)}</strong></div>
          )}
          <div className="dg-total-row"><span>Cash applied</span><strong>{formatPrice(sale.cash_applied, currency)}</strong></div>
          <div className="dg-total-row"><span>Cash tendered</span><strong>{formatPrice(sale.cash_tendered, currency)}</strong></div>
          <div className="dg-total-row"><span>Change returned</span><strong>{formatPrice(sale.change_returned, currency)}</strong></div>
          <div className="dg-total-row"><span>Refund amount</span><strong>{formatPrice(sale.refund_amount, currency)}</strong></div>
          <h3 className="dg-section-title">Customer</h3>
          <div>{sale.customer_name || 'Walk-in customer'}</div>
          {sale.customer_phone && <div className="text-secondary">{sale.customer_phone}</div>}
          {sale.customer_email && <div className="text-secondary">{sale.customer_email}</div>}
          {sale.employee_name && (
            <>
              <h3 className="dg-section-title">Employee</h3>
              <div>{sale.employee_name}</div>
            </>
          )}
        </aside>
      </div>

      <section className="card dg-panel mt-3">
        <div className="dg-panel-heading">
          <h2>Payments</h2>
          <div className="d-flex gap-2">
            {canAddPayment && canInsert && (
              <button type="button" className="btn btn-sm btn-primary btn-ic" onClick={openPayment}><Plus size={15} aria-hidden="true" /> Add payment</button>
            )}
            {canRefund && sale.payments.length > 0 && (
              <button type="button" className="btn btn-sm btn-outline-danger" onClick={openRefund}>Record refund</button>
            )}
          </div>
        </div>
        {sale.payments.length === 0 ? <p className="text-secondary mb-0">No payment has been recorded.</p> : (
          <div className="table-responsive">
            <table className="table app-table align-middle mb-0">
              <thead><tr><th>Method</th><th>Date</th><th className="text-end">Applied</th><th className="text-end">Tendered</th><th className="text-end">Change</th></tr></thead>
              <tbody>
                {sale.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td>{payment.payment_method}</td>
                    <td>{formatDateTime(payment.paid_at)}</td>
                    <td className="text-end">{formatPrice(payment.amount_applied, currency)}</td>
                    <td className="text-end">{payment.tendered_amount === null ? '—' : formatPrice(payment.tendered_amount, currency)}</td>
                    <td className="text-end">{formatPrice(payment.change_amount, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="dg-list-note mb-0">Refunds are retained with their original payment and are available in Double Gold refund history.</p>
      </section>

      {payOpen && (
        <ConfirmModal title="Add payment" confirmLabel="Record payment" busy={payBusy} error={payError} onConfirm={submitPayment} onCancel={() => !payBusy && setPayOpen(false)}>
          <p className="mb-2">Outstanding balance: <strong>{formatPrice(outstanding, currency)}</strong></p>
          <FormField as="select" label="Payment method" name="payment-method" value={payMethod} onChange={(event) => { setPayMethod(event.target.value); setPayKey(newIdempotencyKey()); }}>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="mobile">Mobile</option>
          </FormField>
          <FormField label={payMethod === 'cash' ? 'Cash received' : 'Amount'} name="payment-amount" type="number" min="0.01" step="0.01" value={payAmount} onChange={(event) => { setPayAmount(event.target.value); setPayKey(newIdempotencyKey()); }} required />
          {payMethod === 'cash' && <div className="form-text">Cash above the balance is returned as change. The server calculates it.</div>}
        </ConfirmModal>
      )}

      {refundOpen && (
        <ConfirmModal title="Record refund" confirmLabel="Record refund" danger busy={refundBusy} error={refundError} onConfirm={submitRefund} onCancel={() => !refundBusy && setRefundOpen(false)}>
          <FormField as="select" label="Original payment" name="refund-payment" value={refundPaymentId} onChange={(event) => { setRefundPaymentId(event.target.value); setRefundFieldErrors((current) => ({ ...current, amount: undefined })); setRefundKey(newIdempotencyKey()); }}>
            <option value="">Select a payment</option>
            {sale.payments.map((payment) => <option key={payment.id} value={payment.id}>#{payment.id} · {payment.payment_method} · {formatPrice(payment.amount_applied, currency)}</option>)}
          </FormField>
          <FormField label="Refund amount" name="amount" type="number" min="0.01" step="0.01" value={refundAmount} errors={refundFieldErrors} onChange={(event) => { setRefundAmount(event.target.value); setRefundFieldErrors((current) => ({ ...current, amount: undefined })); setRefundKey(newIdempotencyKey()); }} required />
          <FormField as="textarea" label="Reason" name="reason" value={refundReason} errors={refundFieldErrors} onChange={(event) => { setRefundReason(event.target.value); setRefundFieldErrors((current) => ({ ...current, reason: undefined })); setRefundKey(newIdempotencyKey()); }} rows="3" required />
        </ConfirmModal>
      )}
      {invoiceOpen && invoice && <InvoiceDialog invoiceId={invoice.id} onClose={() => setInvoiceOpen(false)} />}
    </div>
  );
}
