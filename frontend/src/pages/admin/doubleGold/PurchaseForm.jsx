import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { listItems } from '../../../api/items';
import { createPurchase, listSuppliers } from '../../../api/warehouse';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import useCurrency from '../../../hooks/useCurrency';
import { formatPrice } from '../../../utils/format';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import FormField from '../../../components/forms/FormField';
import SearchSelect from '../../../components/forms/SearchSelect';
import { newIdempotencyKey } from './cash';

const today = () => new Date().toISOString().slice(0, 10);
const emptyLine = () => ({ key: newIdempotencyKey(), item_id: '', quantity: '1', unit_cost: '' });

const toCents = (value) => {
  const match = /^\s*(\d{1,10})(?:\.(\d{1,2}))?\s*$/.exec(String(value ?? ''));
  return match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : null;
};

/** Record a purchase from a supplier. Saving adds each line's quantity to the item's stock. */
export default function PurchaseForm({ onClose, onSaved, initialItemId = null }) {
  const toast = useToast();
  const currency = useCurrency();
  const [suppliers, setSuppliers] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({ supplier_id: '', reference: '', purchased_at: today(), notes: '' });
  const [lines, setLines] = useState(() => [initialItemId ? { ...emptyLine(), item_id: String(initialItemId) } : emptyLine()]);
  const [requestKey, setRequestKey] = useState(newIdempotencyKey);

  useEffect(() => {
    let active = true;
    Promise.all([listSuppliers({ per_page: 100, is_active: 1, sort_by: 'name' }), listItems({ per_page: 100, sort_by: 'name', sort_dir: 'asc' })])
      .then(([s, i]) => {
        if (active) {
          setSuppliers(s.data);
          setItems(i.data);
        }
      })
      .catch((err) => active && setError(parseApiError(err).message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const total = useMemo(() => {
    const cents = lines.reduce((sum, line) => {
      const cost = toCents(line.unit_cost);
      const qty = Number.parseInt(line.quantity, 10);
      return cost !== null && qty > 0 ? sum + cost * qty : sum;
    }, 0);
    return (cents / 100).toFixed(2);
  }, [lines]);

  const touch = () => setRequestKey(newIdempotencyKey());
  const changeForm = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors((current) => ({ ...current, [e.target.name]: undefined }));
    touch();
  };
  const changeLine = (key, field, value) => {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, [field]: value } : line)));
    touch();
  };
  const usedIds = lines.map((line) => line.item_id).filter(Boolean);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const fieldErrors = {};
    if (!form.supplier_id) {
      fieldErrors.supplier_id = ['Choose a supplier.'];
    }
    if (!form.purchased_at) {
      fieldErrors.purchased_at = ['Choose the purchase date.'];
    }
    const filled = lines.filter((line) => line.item_id || line.unit_cost);
    if (filled.length === 0) {
      setError('Add at least one item.');
    } else if (filled.some((line) => !line.item_id || !(Number.parseInt(line.quantity, 10) > 0) || toCents(line.unit_cost) === null)) {
      setError('Each line needs an item, a quantity above zero and a valid unit cost.');
    }
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0 || filled.length === 0 || filled.some((line) => !line.item_id || !(Number.parseInt(line.quantity, 10) > 0) || toCents(line.unit_cost) === null)) {
      return;
    }

    setSubmitting(true);
    try {
      await createPurchase({
        idempotency_key: requestKey,
        supplier_id: Number(form.supplier_id),
        reference: form.reference || undefined,
        purchased_at: form.purchased_at,
        notes: form.notes || undefined,
        items: filled.map((line) => ({ item_id: Number(line.item_id), quantity: Number.parseInt(line.quantity, 10), unit_cost: line.unit_cost })),
      });
      toast.success('Purchase recorded. Stock updated.');
      setRequestKey(newIdempotencyKey());
      onSaved();
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.errors);
      const itemsError = parsed.errors.items?.[0];
      setError(itemsError || (Object.keys(parsed.errors).length > 0 ? '' : parsed.message));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDialog title="Purchase" size="lg" loading={loading} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <div className="row g-3">
        <div className="col-md-6">
          <FormField as="select" label="Supplier" name="supplier_id" value={form.supplier_id} onChange={changeForm} errors={errors}>
            <option value="">Select a supplier</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </FormField>
        </div>
        <div className="col-md-3">
          <FormField label="Date" name="purchased_at" type="date" max={today()} value={form.purchased_at} onChange={changeForm} errors={errors} />
        </div>
        <div className="col-md-3">
          <FormField label="Reference" name="reference" value={form.reference} onChange={changeForm} errors={errors} placeholder="Invoice no." />
        </div>
      </div>

      <h3 className="h6 mb-2">Items</h3>
      {lines.map((line, index) => (
        <div className="row g-3 align-items-center mb-3" key={line.key}>
          <div className="col-12 col-md-6">
            <SearchSelect
              ariaLabel={`Item ${index + 1}`}
              placeholder="Search item"
              value={line.item_id}
              onChange={(v) => changeLine(line.key, 'item_id', v)}
              options={items.map((item) => ({
                value: String(item.id),
                label: item.name,
                hint: `stock ${item.stock_quantity}`,
                disabled: usedIds.includes(String(item.id)) && String(item.id) !== line.item_id,
              }))}
            />
          </div>
          <div className="col-5 col-md-3">
            <input className="form-control" type="number" min="1" step="1" aria-label={`Quantity ${index + 1}`} placeholder="Qty" value={line.quantity} onChange={(e) => changeLine(line.key, 'quantity', e.target.value)} />
          </div>
          <div className="col-7 col-md-3 d-flex gap-2">
            <input className="form-control" type="number" min="0" step="0.01" aria-label={`Unit cost ${index + 1}`} placeholder="Unit cost" value={line.unit_cost} onChange={(e) => changeLine(line.key, 'unit_cost', e.target.value)} />
            <button type="button" className="btn btn-outline-danger btn-icon flex-shrink-0" aria-label={`Remove line ${index + 1}`} disabled={lines.length === 1} onClick={() => { setLines((current) => current.filter((l) => l.key !== line.key)); touch(); }}>
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
      <button type="button" className="btn btn-sm btn-outline-primary btn-ic mb-3" onClick={() => setLines((current) => [...current, emptyLine()])}>
        <Plus size={15} aria-hidden="true" /> Add item
      </button>

      <FormField as="textarea" label="Notes" name="notes" rows="2" value={form.notes} onChange={changeForm} errors={errors} />
      <div className="d-flex justify-content-between fw-semibold">
        <span>Total cost</span>
        <span>{formatPrice(total, currency)}</span>
      </div>
    </FormDialog>
  );
}
