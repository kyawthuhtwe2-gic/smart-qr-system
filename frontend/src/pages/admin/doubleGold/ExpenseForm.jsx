import { useEffect, useState } from 'react';
import { createExpense, listExpenseCategories, updateExpense } from '../../../api/warehouse';
import { parseApiError } from '../../../api/client';
import { useToast } from '../../../context/ToastContext';
import Alert from '../../../components/common/Alert';
import FormDialog from '../../../components/common/FormDialog';
import FormField from '../../../components/forms/FormField';

const today = () => new Date().toISOString().slice(0, 10);

/** Add (no `expense`) or edit an expense / charge. */
export default function ExpenseForm({ expense = null, onClose, onSaved }) {
  const editing = Boolean(expense);
  const toast = useToast();
  const [form, setForm] = useState({
    title: expense?.title || '',
    category: expense?.category || '',
    amount: expense?.amount || '',
    expense_date: expense?.expense_date || today(),
    notes: expense?.notes || '',
  });
  const [categories, setCategories] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    listExpenseCategories().then(setCategories).catch(() => {});
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors((current) => ({ ...current, [e.target.name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setErrors({});
    try {
      const payload = { ...form, category: form.category.trim() || null, notes: form.notes || null };
      await (editing ? updateExpense(expense.id, payload) : createExpense(payload));
      toast.success(editing ? 'Expense updated.' : 'Expense recorded.');
      onSaved();
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.errors);
      setError(Object.keys(parsed.errors).length > 0 ? '' : parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDialog title={editing ? 'Edit expense' : 'Add expense'} submitting={submitting} onSubmit={handleSubmit} onClose={onClose}>
      {error && <Alert>{error}</Alert>}
      <FormField label="Title" name="title" value={form.title} onChange={handleChange} errors={errors} placeholder="Rent, electricity, delivery…" required />
      <div className="row g-3">
        <div className="col-md-6">
          <FormField label="Amount" name="amount" type="number" min="0" step="0.01" value={form.amount} onChange={handleChange} errors={errors} required />
        </div>
        <div className="col-md-6">
          <FormField label="Date" name="expense_date" type="date" max={today()} value={form.expense_date} onChange={handleChange} errors={errors} required />
        </div>
      </div>
      <FormField label="Category" name="category" list="expense-categories" value={form.category} onChange={handleChange} errors={errors} placeholder="Optional" />
      <datalist id="expense-categories">
        {categories.map((c) => <option key={c} value={c} />)}
      </datalist>
      <FormField as="textarea" label="Notes" name="notes" rows="2" value={form.notes} onChange={handleChange} errors={errors} />
    </FormDialog>
  );
}
